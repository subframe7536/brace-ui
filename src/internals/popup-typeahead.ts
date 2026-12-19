import { createEffect, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { containsComposed } from './overlay/dom'
import { createTypeahead } from './typeahead'
import type { CreateTypeaheadOptions, TypeaheadController } from './typeahead'

export interface CreatePopupTypeaheadOptions<TItem> extends CreateTypeaheadOptions<TItem> {
  /**
   * Whether the popup is currently open.
   * Opening or closing the popup resets the typing session (except when closed with a non-null
   * `selectedIndex`, allowing closed-trigger typeahead to continue across selections).
   */
  open: Accessor<boolean>
  /**
   * Whether popup typeahead is currently enabled.
   * @default () => true
   */
  enabled?: Accessor<boolean>
  /**
   * Anchor/trigger element of the popup composite, used by `onBlur` to keep the session alive
   * when focus moves between the trigger and the popup.
   */
  anchorElement?: Accessor<Element | null | undefined>
  /**
   * Floating/popup element of the popup composite, used by `onBlur` to keep the session alive
   * when focus moves between the trigger and the popup.
   */
  popupElement?: Accessor<Element | null | undefined>
}

export interface PopupTypeaheadController extends TypeaheadController {
  /**
   * Ends the typing session when focus leaves both the anchor and popup elements.
   */
  onBlur: (event: FocusEvent) => void
}

/**
 * Popup/trigger typeahead adapter aligned with Base UI v1.10.0 `usePopupTypeahead`.
 *
 * Wraps the shared `createTypeahead` / `createTypeaheadCore` engine with popup open/close session
 * reset and composite-aware blur handling across trigger and floating elements.
 */
export function createPopupTypeahead<TItem>(
  options: CreatePopupTypeaheadOptions<TItem>,
): PopupTypeaheadController {
  const typeahead = createTypeahead(options)

  createEffect(
    () => ({
      isOpen: options.open(),
      selected: options.selectedIndex?.() ?? null,
    }),
    ({ isOpen, selected }) => {
      if (!isOpen && selected !== null) {
        return
      }
      typeahead.reset()
    },
    { defer: true },
  )

  function onBlur(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null
    if (next) {
      const anchor = options.anchorElement ? untrack(options.anchorElement) : null
      const popup = options.popupElement ? untrack(options.popupElement) : null
      const withinComposite =
        (anchor !== null && anchor !== undefined && containsComposed(anchor, next)) ||
        (popup !== null && popup !== undefined && containsComposed(popup, next))
      if (withinComposite) {
        return
      }
    }
    typeahead.endSession()
  }

  return {
    handleKeyDown(event: KeyboardEvent): boolean {
      if (options.enabled && !untrack(options.enabled)) {
        return false
      }
      return typeahead.handleKeyDown(event)
    },
    onBlur,
    endSession: typeahead.endSession,
    reset: typeahead.reset,
    get isTyping() {
      return typeahead.isTyping
    },
  }
}
