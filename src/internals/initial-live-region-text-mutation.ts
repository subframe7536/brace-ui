import { createEffect, createSignal } from 'solid-js'
import type { Accessor } from 'solid-js'

import { isIOSPlatform } from './overlay/dom'
import { createTimeout } from './timeout-manager'

// Word Joiner is invisible and zero-width, so it forces a text mutation without shifting layout.
const LIVE_REGION_MARKER = '\u2060'
// Safari VoiceOver needs roughly 200ms to reliably notice the initial polite live-region change.
export const INITIAL_LIVE_REGION_TEXT_MUTATION_RESET_DELAY = 200

function findLastTextNode(root: HTMLElement): Text | null {
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let lastTextNode: Text | null = null

  while (walker.nextNode()) {
    const textNode = walker.currentNode as Text
    if (textNode.nodeValue !== '') {
      lastTextNode = textNode
    }
  }

  return lastTextNode
}

/**
 * Marks the first announcement of a polite live region by appending a word joiner to its last
 * text node, then restoring the text after a short delay. Skipped on iOS.
 * Returns a `ref` callback; must be called in a reactive owner.
 *
 * @param present Whether the live region element is currently rendered. Re-runs the marker each
 * time a conditionally rendered element reappears with text.
 */
export function createInitialLiveRegionTextMutation<T extends HTMLElement>(
  present: Accessor<boolean> = () => true,
): (element: T) => void {
  const timeout = createTimeout()
  const [element, setElement] = createSignal<T | undefined>(undefined)

  createEffect(
    () => ({ root: element(), present: present() }),
    ({ root, present: isPresent }) => {
      if (!isPresent || !root || isIOSPlatform()) {
        return
      }

      const textNode = findLastTextNode(root)
      if (!textNode) {
        return
      }

      const originalValue = textNode.data
      const markedValue = `${originalValue}${LIVE_REGION_MARKER}`
      textNode.nodeValue = markedValue

      timeout.start(INITIAL_LIVE_REGION_TEXT_MUTATION_RESET_DELAY, () => {
        if (textNode.nodeValue === markedValue) {
          textNode.nodeValue = originalValue
        }
      })

      return () => {
        timeout.clear()
        if (textNode.nodeValue === markedValue) {
          textNode.nodeValue = originalValue
        }
      }
    },
  )

  return (node: T) => setElement(() => node)
}
