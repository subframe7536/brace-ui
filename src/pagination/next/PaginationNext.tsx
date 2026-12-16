import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePaginationRootContext } from '../root/PaginationRootContext'
import { createPaginationTrigger } from '../utils/create-pagination-trigger'

export interface PaginationNextState extends Record<string, unknown> {
  /**
   * Whether the next page trigger is disabled.
   */
  disabled: boolean
}

export interface PaginationNextProps
  extends NativeButtonProps, BaseUIComponentProps<'button', PaginationNextState> {
  /**
   * Whether the button should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the button remains focusable when disabled.
   * Defaults to `true` when disabled only because the last page has been reached
   * (retaining keyboard focus across boundary steps), and `false` when disabled via
   * `Pagination.Root` or this part's `disabled` prop. Pass `true` or `false` to override.
   */
  focusableWhenDisabled?: boolean | undefined
}

/**
 * A button or link that navigates to the next page.
 * Renders a `<button>` element, or an `<a>` element when `getHref` is provided on `Pagination.Root`.
 */
export function PaginationNext(props: PaginationNextProps): JSX.Element {
  const root = usePaginationRootContext()

  const trigger = createPaginationTrigger({
    root,
    targetPage: () => root.page() + 1,
    onSelect: (ev, triggerEl) => {
      root.stepPage(1, REASONS.triggerPress, ev, triggerEl)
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

  const state: PaginationNextState = {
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

export namespace PaginationNext {
  export type State = PaginationNextState
  export type Props = PaginationNextProps
}
