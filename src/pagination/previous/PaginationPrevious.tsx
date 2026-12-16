import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePaginationRootContext } from '../root/PaginationRootContext'
import { createPaginationTrigger } from '../utils/create-pagination-trigger'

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
   * Defaults to `true` when disabled only because the first page has been reached
   * (retaining keyboard focus across boundary steps), and `false` when disabled via
   * `Pagination.Root` or this part's `disabled` prop. Pass `true` or `false` to override.
   */
  focusableWhenDisabled?: boolean | undefined
}

/**
 * A button or link that navigates to the previous page.
 * Renders a `<button>` element, or an `<a>` element when `getHref` is provided on `Pagination.Root`.
 */
export function PaginationPrevious(props: PaginationPreviousProps): JSX.Element {
  const root = usePaginationRootContext()

  const trigger = createPaginationTrigger({
    root,
    targetPage: () => root.page() - 1,
    onSelect: (ev, triggerEl) => {
      root.stepPage(-1, REASONS.triggerPress, ev, triggerEl)
    },
    disabled: () => Boolean(props.disabled),
    focusableWhenDisabled: () =>
      props.focusableWhenDisabled ?? (!root.disabled() && !props.disabled),
    nativeButton: () => props.nativeButton ?? true,
    tabIndex: () => props.tabindex,
    type: () => props.type,
    onClick: () => props.onClick,
    onKeyDown: () => props.onKeyDown,
    onKeyUp: () => props.onKeyUp,
  })

  const state: PaginationPreviousState = {
    get disabled() {
      return trigger.isDisabled()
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

  return (
    <Render
      defaultTag={trigger.defaultTag()}
      state={state}
      type={trigger.type()}
      role={trigger.role()}
      disabled={trigger.disabledAttr()}
      aria-disabled={trigger.ariaDisabled()}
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

export namespace PaginationPrevious {
  export type State = PaginationPreviousState
  export type Props = PaginationPreviousProps
}
