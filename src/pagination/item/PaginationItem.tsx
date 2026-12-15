import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { invokeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePaginationRootContext } from '../root/PaginationRootContext'

export interface PaginationItemState extends Record<string, unknown> {
  /**
   * The 1-indexed page number of this item.
   */
  page: number
  /**
   * Whether this item represents the currently active page.
   */
  current: boolean
  /**
   * Whether this item is disabled.
   */
  disabled: boolean
}

export interface PaginationItemProps
  extends NativeButtonProps, BaseUIComponentProps<'button', PaginationItemState> {
  /**
   * The 1-indexed page number represented by this item.
   */
  page: number
  /**
   * Whether this item should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the item remains focusable when disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined
}

function isModifiedClick(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0
}

/**
 * A button or link that navigates to a specific page number.
 * Renders a `<button>` element, or an `<a>` element when `getHref` is provided on `Pagination.Root`.
 */
export function PaginationItem(props: PaginationItemProps): JSX.Element {
  const root = usePaginationRootContext()

  const isCurrent = () => root.page() === props.page
  const isDisabled = () => Boolean(props.disabled) || root.disabled()
  const rawHref = () => root.getHref()?.(props.page)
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
    // oxlint-disable-next-line subf/solid-reactivity -- callback runs inside an event handler, not during render
    behavior.handleClick(event, (ev) => {
      if (isLink() && isModifiedClick(ev)) {
        return
      }
      root.selectPage(
        props.page,
        REASONS.itemPress,
        ev,
        ev.currentTarget instanceof Element ? ev.currentTarget : undefined,
      )
    })
  }

  const state: PaginationItemState = {
    get page() {
      return props.page
    },
    get current() {
      return isCurrent()
    },
    get disabled() {
      return isDisabled()
    },
  }

  const rest = omit(
    props,
    'page',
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
      aria-current={isCurrent() ? 'page' : undefined}
      data-current={isCurrent() ? '' : undefined}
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

export namespace PaginationItem {
  export type State = PaginationItemState
  export type Props = PaginationItemProps
}
