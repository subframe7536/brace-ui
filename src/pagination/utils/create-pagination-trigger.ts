import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, onSettled } from 'solid-js'
import type { Accessor } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { ensureBaseUIEvent, invokeHandlers } from '../../internals/events'
import { getActiveElement } from '../../internals/overlay/dom'
import { REASONS } from '../../internals/reasons'
import type { BaseUIEvent } from '../../internals/types'
import { callHandler } from '../../internals/utils'
import type { PaginationRootContextValue } from '../root/PaginationRootContext'

import { isValidPage } from './range'

function isModifiedClick(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0
}

export interface PaginationTriggerOptions {
  root: PaginationRootContextValue
  targetPage: Accessor<number>
  step?: 1 | -1
  disabled: Accessor<boolean>
  focusableWhenDisabled: Accessor<boolean>
  nativeButton: Accessor<boolean>
  tabIndex: Accessor<number | string | JSX.RemoveAttribute>
  type: Accessor<JSX.ButtonHTMLAttributes<HTMLButtonElement>['type']>
  onClick: Accessor<JSX.EventHandlerUnion<HTMLButtonElement, BaseUIEvent<MouseEvent>> | undefined>
  onKeyDown: Accessor<
    JSX.EventHandlerUnion<HTMLButtonElement, BaseUIEvent<KeyboardEvent>> | undefined
  >
  onKeyUp: Accessor<
    JSX.EventHandlerUnion<HTMLButtonElement, BaseUIEvent<KeyboardEvent>> | undefined
  >
}

export interface PaginationTrigger {
  readonly isTargetValid: Accessor<boolean>
  readonly isDisabled: Accessor<boolean>
  readonly isLink: Accessor<boolean>
  readonly href: Accessor<string | undefined>
  readonly defaultTag: Accessor<'button'>
  ref: (element: HTMLElement) => void
  readonly type: Accessor<'button' | 'submit' | 'reset' | undefined>
  readonly role: Accessor<'button' | 'link' | undefined>
  readonly disabledAttr: Accessor<boolean | undefined>
  readonly ariaDisabled: Accessor<'true' | undefined>
  readonly dataDisabled: Accessor<'' | undefined>
  readonly tabIndex: Accessor<number | string | JSX.RemoveAttribute>
  handleClick: (event: MouseEvent & { currentTarget: HTMLButtonElement; target: Element }) => void
  handleKeyDown: (
    event: KeyboardEvent & { currentTarget: HTMLButtonElement; target: Element },
  ) => void
  handleKeyUp: (
    event: KeyboardEvent & { currentTarget: HTMLButtonElement; target: Element },
  ) => void
}

/**
 * Shared trigger behavior for `Pagination.Item`, `Pagination.Previous`, and `Pagination.Next`:
 * target-page validity, stable link mode, disabled semantics, modified clicks, and keyboard handling.
 */
export function createPaginationTrigger(options: PaginationTriggerOptions): PaginationTrigger {
  const [heldLink, setHeldLink] = createSignal<{ page: number; href: string } | undefined>(
    undefined,
  )
  let clearHoldTimer: ReturnType<typeof setTimeout> | undefined

  const clearHeldLink = (): void => {
    if (clearHoldTimer !== undefined) {
      clearTimeout(clearHoldTimer)
      clearHoldTimer = undefined
    }
    setHeldLink(undefined)
  }

  onSettled(() => () => {
    if (clearHoldTimer !== undefined) {
      clearTimeout(clearHoldTimer)
      clearHoldTimer = undefined
    }
  })

  const isPageValid = (page: number): boolean => isValidPage(page, options.root.pageCount())
  const isTargetValid = (): boolean => isPageValid(options.targetPage())
  const isExplicitlyDisabled = (): boolean => options.disabled() || options.root.disabled()
  const isDisabled = (): boolean => isExplicitlyDisabled() || !isTargetValid()

  const hasGetHref = (): boolean => options.root.getHref() !== undefined

  const link = createMemo(() => {
    const held = heldLink()
    if (held) {
      // A disabled or invalidated page has no URL even while its anchor is held.
      return isExplicitlyDisabled() || !isPageValid(held.page) ? undefined : held
    }
    const getHref = options.root.getHref()
    if (!getHref || isDisabled()) {
      return undefined
    }
    const page = options.targetPage()
    const href = getHref(page)
    return href === undefined ? undefined : { page, href }
  })

  // Keep link mode stable at disabled boundaries whenever `getHref` is provided without invoking
  // `getHref` for invalid or disabled targets. When enabled with a valid target, returning
  // `undefined` from `getHref` falls back to button mode for mixed button/link pagination.
  const isLink = (): boolean =>
    heldLink() !== undefined || link() !== undefined || (hasGetHref() && isDisabled())
  const href = (): string | undefined => link()?.href

  let currentElement: HTMLElement | undefined
  let focusedBeforeReplacement: HTMLElement | undefined
  let previousTag: 'a' | 'button' | undefined

  const defaultTag = (): 'button' => {
    const tag = isLink() ? 'a' : 'button'
    if (previousTag !== tag) {
      previousTag = tag
      focusedBeforeReplacement =
        currentElement && getActiveElement(currentElement.ownerDocument) === currentElement
          ? currentElement
          : undefined
    }
    return tag as 'button'
  }

  const ref = (element: HTMLElement): void => {
    currentElement = element
    const previous = focusedBeforeReplacement
    focusedBeforeReplacement = undefined
    if (!previous || previous === element) {
      return
    }
    // The ref runs before insertion, so let Render finish swapping the element.
    queueMicrotask(() => {
      const doc = element.ownerDocument
      const activeElement = getActiveElement(doc)
      if (
        currentElement === element &&
        element.isConnected &&
        !previous.isConnected &&
        (!activeElement || activeElement === doc.body) &&
        (!isDisabled() || options.focusableWhenDisabled())
      ) {
        element.focus({ preventScroll: true })
      }
    })
  }

  const behavior = createButtonBehavior({
    disabled: isDisabled,
    focusableWhenDisabled: options.focusableWhenDisabled,
    nativeButton: () => isLink() || options.nativeButton(),
    tabIndex: options.tabIndex,
    type: options.type,
  })

  const linkTabIndex = (): number | string | JSX.RemoveAttribute => {
    const raw = options.tabIndex()
    const explicit = raw === false ? undefined : raw
    if (!isDisabled()) {
      return explicit
    }
    return options.focusableWhenDisabled() ? (explicit ?? 0) : undefined
  }

  return {
    isTargetValid,
    isDisabled,
    isLink,
    href,
    defaultTag,
    ref,
    type: () => (isLink() ? undefined : behavior.type()),
    role: () => (isLink() ? (isDisabled() ? 'link' : undefined) : behavior.role()),
    disabledAttr: () => (isLink() ? undefined : behavior.disabled()),
    ariaDisabled: () => (isLink() ? (isDisabled() ? 'true' : undefined) : behavior.ariaDisabled()),
    dataDisabled: () => behavior.dataDisabled(),
    tabIndex: () => (isLink() ? linkTabIndex() : behavior.tabIndex()),
    handleClick(event) {
      const active = link()
      if (isDisabled() || (heldLink() && !active)) {
        event.preventDefault()
        return
      }
      // Snapshot before user code can change the page or getHref and flush synchronously.
      // Even a fixed Item can lose its anchor if a reactive URL becomes undefined.
      const userClick = options.onClick()
      const modified = active !== undefined && isModifiedClick(event)
      const hold =
        active &&
        !modified &&
        !event.defaultPrevented &&
        (userClick || active.page !== options.root.page()) &&
        clearHoldTimer === undefined
      if (hold) {
        setHeldLink(active)
        // Browser default activation can run after microtask checkpoints during bubbling.
        clearHoldTimer = setTimeout(clearHeldLink, 0)
      }

      const ev = ensureBaseUIEvent(event)
      callHandler(ev, userClick)
      const { root, step } = options
      if (active) {
        // Revalidate the clicked page, not the new step target. Even when the
        // internal handler is skipped, an invalidated href must not navigate.
        if (isExplicitlyDisabled() || !isPageValid(active.page)) {
          ev.preventDefault()
        } else if (!modified && !ev.baseUIHandlerPrevented) {
          root.selectPage(
            active.page,
            step ? REASONS.triggerPress : REASONS.itemPress,
            ev,
            ev.currentTarget,
          )
        }
      } else if (!ev.baseUIHandlerPrevented) {
        behavior.handleClick(ev, () => {
          if (step) {
            root.stepPage(step, REASONS.triggerPress, ev, ev.currentTarget)
          } else {
            root.selectPage(options.targetPage(), REASONS.itemPress, ev, ev.currentTarget)
          }
        })
      }

      if (hold && event.defaultPrevented) {
        clearHeldLink()
      }
    },
    handleKeyDown(event) {
      if (isDisabled()) {
        behavior.handleKeyDown(event)
        return
      }
      invokeHandlers(event, options.onKeyDown(), behavior.handleKeyDown)
    },
    handleKeyUp(event) {
      if (isDisabled()) {
        return
      }
      invokeHandlers(event, options.onKeyUp(), behavior.handleKeyUp)
    },
  }
}
