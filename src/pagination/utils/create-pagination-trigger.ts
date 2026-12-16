import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, onSettled } from 'solid-js'
import type { Accessor } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { invokeHandlers } from '../../internals/events'
import type { BaseUIEvent } from '../../internals/types'
import type { PaginationRootContextValue } from '../root/PaginationRootContext'

import { isValidPage } from './range'

function isModifiedClick(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0
}

export interface PaginationTriggerOptions {
  root: PaginationRootContextValue
  targetPage: Accessor<number>
  onSelect: (event: MouseEvent, trigger: Element | undefined) => void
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
  const [heldHref, setHeldHref] = createSignal<string | undefined>(undefined)
  let clearHoldTimer: ReturnType<typeof setTimeout> | undefined

  const clearHeldHref = (): void => {
    if (clearHoldTimer !== undefined) {
      clearTimeout(clearHoldTimer)
      clearHoldTimer = undefined
    }
    setHeldHref(undefined)
  }

  onSettled(() => () => {
    if (clearHoldTimer !== undefined) {
      clearTimeout(clearHoldTimer)
      clearHoldTimer = undefined
    }
  })

  const isTargetValid = (): boolean => isValidPage(options.targetPage(), options.root.pageCount())
  const isDisabled = (): boolean =>
    options.disabled() || options.root.disabled() || !isTargetValid()

  const hasGetHref = (): boolean => options.root.getHref() !== undefined

  const rawHref = createMemo((): string | undefined => {
    const getHref = options.root.getHref()
    if (!getHref || isDisabled()) {
      return undefined
    }
    return getHref(options.targetPage())
  })

  // Keep link mode stable at disabled boundaries whenever `getHref` is provided without invoking
  // `getHref` for invalid or disabled targets. When enabled with a valid target, returning
  // `undefined` from `getHref` falls back to button mode for mixed button/link pagination.
  const isLink = (): boolean => {
    if (!hasGetHref()) {
      return false
    }
    if (isDisabled()) {
      return true
    }
    return rawHref() !== undefined
  }

  const href = (): string | undefined => heldHref() ?? (isDisabled() ? undefined : rawHref())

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

  const handleInternalClick = (event: MouseEvent): void => {
    // oxlint-disable-next-line subf/solid-reactivity -- callback runs inside an event handler, not during render
    behavior.handleClick(event, (ev) => {
      if (isLink() && isModifiedClick(ev)) {
        return
      }

      // Hold the activated href through the click event's microtask checkpoints and browser
      // default anchor activation so Previous/Next navigate to the target that was clicked
      // even when state updates flush before bubbling listeners or default activation run.
      const activeHref = isLink() ? rawHref() : undefined
      if (activeHref !== undefined) {
        if (clearHoldTimer !== undefined) {
          clearTimeout(clearHoldTimer)
        }
        setHeldHref(activeHref)
        clearHoldTimer = setTimeout(() => {
          clearHoldTimer = undefined
          setHeldHref(undefined)
        }, 0)
      }

      options.onSelect(ev, ev.currentTarget instanceof Element ? ev.currentTarget : undefined)

      if (activeHref !== undefined && ev.defaultPrevented) {
        clearHeldHref()
      }
    })
  }

  return {
    isTargetValid,
    isDisabled,
    isLink,
    href,
    defaultTag: () => (isLink() ? 'a' : 'button') as 'button',
    type: () => (isLink() ? undefined : behavior.type()),
    role: () => (isLink() ? (isDisabled() ? 'link' : undefined) : behavior.role()),
    disabledAttr: () => (isLink() ? undefined : behavior.disabled()),
    ariaDisabled: () => (isLink() ? (isDisabled() ? 'true' : undefined) : behavior.ariaDisabled()),
    dataDisabled: () => behavior.dataDisabled(),
    tabIndex: () => (isLink() ? linkTabIndex() : behavior.tabIndex()),
    handleClick(event) {
      if (isDisabled()) {
        event.preventDefault()
        return
      }
      invokeHandlers(event, options.onClick(), handleInternalClick)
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
