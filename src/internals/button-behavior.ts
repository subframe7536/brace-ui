import type { JSX } from '@solidjs/web'
import type { Accessor } from 'solid-js'

function dispatchClick(target: HTMLElement, event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    target.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: target.ownerDocument.defaultView,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
      }),
    )
    return
  }
  target.click()
}

function isNativelyTabbableElement(el: HTMLElement | null): boolean {
  if (!el) {
    return false
  }
  const tag = el.tagName
  if (tag === 'A' || tag === 'AREA') {
    return el.hasAttribute('href')
  }
  if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
    return true
  }
  if (tag === 'SUMMARY') {
    return true
  }
  if ((tag === 'AUDIO' || tag === 'VIDEO') && el.hasAttribute('controls')) {
    return true
  }
  return el.isContentEditable
}

export interface ButtonBehaviorOptions {
  disabled: Accessor<boolean>
  focusableWhenDisabled?: Accessor<boolean>
  composite?: Accessor<boolean>
  nativeButton: Accessor<boolean>
  element?: Accessor<HTMLElement | null>
  tabIndex?: Accessor<number | string | JSX.RemoveAttribute>
  type?: Accessor<JSX.ButtonHTMLAttributes<HTMLButtonElement>['type']>
}

export interface ButtonBehavior {
  readonly type: Accessor<'button' | 'submit' | 'reset' | undefined>
  readonly disabled: Accessor<boolean | undefined>
  readonly ariaDisabled: Accessor<'true' | undefined>
  readonly dataDisabled: Accessor<'' | undefined>
  readonly role: Accessor<'button' | undefined>
  readonly tabIndex: Accessor<number | string | JSX.RemoveAttribute>
  handleClick: (event: MouseEvent, onActivate?: (event: MouseEvent) => void) => boolean
  handleKeyDown: (event: KeyboardEvent) => void
  handleKeyUp: (event: KeyboardEvent) => void
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable
}

/**
 * Shared Base UI button accessibility and keyboard activation semantics for native `<button>`
 * elements and custom non-native button elements (`nativeButton={false}`).
 */
export function createButtonBehavior(options: ButtonBehaviorOptions): ButtonBehavior {
  const focusableWhenDisabled = () => Boolean(options.focusableWhenDisabled?.())

  const type = (): 'button' | 'submit' | 'reset' | undefined => {
    if (!options.nativeButton()) {
      return undefined
    }
    const explicit = options.type?.()
    return explicit === 'button' || explicit === 'submit' || explicit === 'reset'
      ? explicit
      : 'button'
  }

  const disabled = (): boolean | undefined =>
    options.nativeButton() && options.disabled() && !focusableWhenDisabled() ? true : undefined

  const ariaDisabled = (): 'true' | undefined =>
    options.disabled() && (!options.nativeButton() || focusableWhenDisabled()) ? 'true' : undefined

  const dataDisabled = (): '' | undefined => (options.disabled() ? '' : undefined)

  const role = (): 'button' | undefined => (options.nativeButton() ? undefined : 'button')

  const tabIndex = (): number | string | JSX.RemoveAttribute => {
    const raw = options.tabIndex?.()
    const explicit = raw === false ? undefined : raw
    if (options.disabled()) {
      if (focusableWhenDisabled()) {
        return explicit ?? 0
      }
      if (options.nativeButton()) {
        return explicit
      }
      return isNativelyTabbableElement(options.element?.() ?? null) ? -1 : undefined
    }
    if (!options.nativeButton()) {
      return explicit ?? 0
    }
    return explicit
  }

  function handleClick(event: MouseEvent, onActivate?: (event: MouseEvent) => void): boolean {
    if (options.disabled()) {
      event.preventDefault()
      return false
    }
    onActivate?.(event)
    return true
  }

  function handleKeyDown(event: KeyboardEvent): void {
    const isEnter = event.key === 'Enter'
    const isSpace = event.key === ' '
    if (!isEnter && !isSpace) {
      return
    }

    if (options.disabled()) {
      if (focusableWhenDisabled() || !options.nativeButton()) {
        event.preventDefault()
      }
      return
    }

    if (options.nativeButton()) {
      return
    }

    if (event.target !== event.currentTarget || isEditableTarget(event.target)) {
      return
    }

    if (isSpace) {
      if (event.defaultPrevented) {
        return
      }
      event.preventDefault()
      if (options.composite?.() && !event.repeat && event.currentTarget instanceof HTMLElement) {
        dispatchClick(event.currentTarget, event)
      }
      return
    }

    if (isEnter) {
      if (event.defaultPrevented) {
        return
      }
      event.preventDefault()
      if (!event.repeat && event.currentTarget instanceof HTMLElement) {
        dispatchClick(event.currentTarget, event)
      }
    }
  }

  function handleKeyUp(event: KeyboardEvent): void {
    if (event.key !== ' ') {
      return
    }
    if (options.disabled() || options.nativeButton() || options.composite?.()) {
      return
    }
    if (event.defaultPrevented) {
      return
    }
    if (event.target !== event.currentTarget || isEditableTarget(event.target)) {
      return
    }
    event.preventDefault()
    if (event.currentTarget instanceof HTMLElement) {
      dispatchClick(event.currentTarget, event)
    }
  }

  return {
    type,
    disabled,
    ariaDisabled,
    dataDisabled,
    role,
    tabIndex,
    handleClick,
    handleKeyDown,
    handleKeyUp,
  }
}
