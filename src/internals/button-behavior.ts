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

export interface ButtonBehaviorOptions {
  disabled: Accessor<boolean>
  focusableWhenDisabled?: Accessor<boolean>
  composite?: Accessor<boolean>
  nativeButton: Accessor<boolean>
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

function isButtonElement(elem: Element | null): elem is HTMLButtonElement {
  return elem instanceof HTMLElement && elem.tagName === 'BUTTON'
}

function isValidLinkElement(elem: Element | null): boolean {
  return elem instanceof HTMLElement && elem.tagName === 'A' && elem.hasAttribute('href')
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
      return -1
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

    const isCurrentTarget = event.target === event.currentTarget && !isEditableTarget(event.target)
    const currentTarget = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
    const isNative = options.nativeButton()
    const isComposite = Boolean(options.composite?.())
    const isButton = isButtonElement(currentTarget)
    const isLink = !isNative && isValidLinkElement(currentTarget)

    if (isCurrentTarget && isComposite && isSpace) {
      if (event.defaultPrevented) {
        return
      }
      event.preventDefault()
      if (currentTarget && (!isNative || isButton) && !event.repeat) {
        dispatchClick(currentTarget, event)
      }
      return
    }

    if (isNative || !isCurrentTarget || isLink) {
      // Space activates links on keyup (matching composite/button semantics); prevent page scroll.
      // Enter is left to the browser's native link activation.
      if (isCurrentTarget && isLink && isSpace) {
        event.preventDefault()
      }
      return
    }

    if (isSpace) {
      if (event.defaultPrevented) {
        return
      }
      event.preventDefault()
      return
    }

    if (isEnter) {
      if (event.defaultPrevented) {
        return
      }
      event.preventDefault()
      if (!event.repeat && currentTarget) {
        dispatchClick(currentTarget, event)
      }
    }
  }

  function handleKeyUp(event: KeyboardEvent): void {
    if (event.key !== ' ' || options.disabled()) {
      return
    }
    const isNative = options.nativeButton()
    const isComposite = Boolean(options.composite?.())
    const currentTarget = event.currentTarget instanceof HTMLElement ? event.currentTarget : null

    // Prevent native <button> from dispatching a duplicate click on Space keyup
    // after composite Space keydown already activated it.
    if (
      event.target === event.currentTarget &&
      isNative &&
      isComposite &&
      isButtonElement(currentTarget)
    ) {
      event.preventDefault()
      return
    }

    if (isNative || isComposite) {
      return
    }
    if (event.defaultPrevented) {
      return
    }
    if (event.target !== event.currentTarget || isEditableTarget(event.target)) {
      return
    }
    event.preventDefault()
    if (currentTarget) {
      dispatchClick(currentTarget, event)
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
