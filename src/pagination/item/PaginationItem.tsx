import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePaginationRootContext } from '../root/PaginationRootContext'
import { createPaginationTrigger } from '../utils/create-pagination-trigger'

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
   * Whether this item is disabled (including when `page` is non-integral or out of range).
   */
  disabled: boolean
}

export interface PaginationItemProps
  extends NativeButtonProps, BaseUIComponentProps<'button', PaginationItemState> {
  /**
   * The 1-indexed page number represented by this item.
   * Non-integral or out-of-range values are treated as disabled and non-interactive.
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

/**
 * A button or link that navigates to a specific page number.
 * Renders a `<button>` element, or an `<a>` element when `getHref` is provided on `Pagination.Root`.
 */
export function PaginationItem(props: PaginationItemProps): JSX.Element {
  const root = usePaginationRootContext()

  const trigger = createPaginationTrigger({
    root,
    targetPage: () => props.page,
    onSelect: (ev, triggerEl) => {
      root.selectPage(props.page, REASONS.itemPress, ev, triggerEl)
    },
    disabled: () => Boolean(props.disabled),
    focusableWhenDisabled: () => Boolean(props.focusableWhenDisabled),
    nativeButton: () => props.nativeButton ?? true,
    tabIndex: () => props.tabindex,
    type: () => props.type,
    onClick: () => props.onClick,
    onKeyDown: () => props.onKeyDown,
    onKeyUp: () => props.onKeyUp,
  })

  const isCurrent = () => trigger.isTargetValid() && root.page() === props.page

  const state: PaginationItemState = {
    get page() {
      return props.page
    },
    get current() {
      return isCurrent()
    },
    get disabled() {
      return trigger.isDisabled()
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

  return (
    <Render
      defaultTag={trigger.defaultTag()}
      state={state}
      type={trigger.type()}
      role={trigger.role()}
      disabled={trigger.disabledAttr()}
      aria-disabled={trigger.ariaDisabled()}
      aria-current={isCurrent() ? 'page' : undefined}
      data-current={isCurrent() ? '' : undefined}
      data-disabled={trigger.dataDisabled()}
      tabindex={trigger.tabIndex()}
      {...(trigger.href() !== undefined ? { href: trigger.href() } : {})}
      {...rest}
      onClick={trigger.handleClick}
      onKeyDown={trigger.handleKeyDown}
      onKeyUp={trigger.handleKeyUp}
    />
  )
}

export namespace PaginationItem {
  export type State = PaginationItemState
  export type Props = PaginationItemProps
}
