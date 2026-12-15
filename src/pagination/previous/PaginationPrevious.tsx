import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { invokeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePaginationRootContext } from '../root/PaginationRootContext'

export interface PaginationPreviousState extends Record<string, unknown> {
  /**
   * Whether the previous page trigger is disabled.
   */
  disabled: boolean
}

export interface PaginationPreviousProps
  extends NativeButtonProps, BaseUIComponentProps<'button', PaginationPreviousState> {
  /**
   * Whether the button should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the button remains focusable when disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined
}

function isModifiedClick(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0
}

/**
 * A button or link that navigates to the previous page.
 * Renders a `<button>` element, or an `<a>` element when `getHref` is provided on `Pagination.Root`.
 */
export function PaginationPrevious(props: PaginationPreviousProps): JSX.Element {
  const root = usePaginationRootContext()

  const isDisabled = () => Boolean(props.disabled) || root.disabled() || root.page() <= 1
  const rawHref = () => root.getHref()?.(root.page() - 1)
  const isLink = () => rawHref() !== undefined
  const href = () => (isDisabled() ? undefined : rawHref())
  const focusableWhenDisabled = () => Boolean(props.focusableWhenDisabled)
  const isNativeButton = () => props.nativeButton ?? true

  const behavior = createButtonBehavior({
    disabled: isDisabled,
    focusableWhenDisabled,
    nativeButton: () => isLink() || isNativeButton(),
    tabIndex: () => props.tabindex,
    type: () => props.type,
  })

  const handleClick = (event: MouseEvent): void => {
    behavior.handleClick(event, (ev) => {
      if (isLink() && isModifiedClick(ev)) {
        return
      }
      root.selectPage(
        root.page() - 1,
        REASONS.triggerPress,
        ev,
        ev.currentTarget instanceof Element ? ev.currentTarget : undefined,
      )
    })
  }

  const state: PaginationPreviousState = {
    get disabled() {
      return isDisabled()
    },
  }

  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'focusableWhenDisabled',
    'type',
    'tabindex',
    'onClick',
    'onKeyDown',
    'onKeyUp',
  )

  const linkTabIndex = () => {
    if (!isDisabled()) {
      return props.tabindex
    }
    return focusableWhenDisabled() ? (props.tabindex ?? 0) : undefined
  }

  return (
    <Render
      defaultTag={(isLink() ? 'a' : 'button') as 'button'}
      state={state}
      type={isLink() ? undefined : behavior.type()}
      role={isLink() ? (isDisabled() ? 'link' : undefined) : behavior.role()}
      disabled={isLink() ? undefined : behavior.disabled()}
      aria-disabled={isLink() ? (isDisabled() ? 'true' : undefined) : behavior.ariaDisabled()}
      data-disabled={behavior.dataDisabled()}
      tabindex={isLink() ? linkTabIndex() : behavior.tabIndex()}
      {...(href() !== undefined ? { href: href() } : {})}
      {...rest}
      onClick={(event) => {
        if (isDisabled()) {
          event.preventDefault()
          return
        }
        invokeHandlers(event, props.onClick, handleClick)
      }}
      onKeyDown={(event) => {
        if (isDisabled()) {
          behavior.handleKeyDown(event)
          return
        }
        invokeHandlers(event, props.onKeyDown, behavior.handleKeyDown)
      }}
      onKeyUp={(event) => {
        if (isDisabled()) {
          return
        }
        invokeHandlers(event, props.onKeyUp, behavior.handleKeyUp)
      }}
    />
  )
}

export namespace PaginationPrevious {
  export type State = PaginationPreviousState
  export type Props = PaginationPreviousProps
}
