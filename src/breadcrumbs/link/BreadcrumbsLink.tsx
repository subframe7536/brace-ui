import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { invokeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'

export interface BreadcrumbsLinkState extends Record<string, unknown> {
  /**
   * Whether the breadcrumb link represents the current page.
   */
  current: boolean
  /**
   * Whether the breadcrumb link is disabled.
   */
  disabled: boolean
}

export interface BreadcrumbsLinkProps extends BaseUIComponentProps<'a', BreadcrumbsLinkState> {
  /**
   * Whether this link represents the current page.
   * Sets `aria-current="page"` and `data-current`.
   * @default false
   */
  current?: boolean | undefined
  /**
   * Whether this link should ignore user interaction.
   * Sets `aria-disabled="true"` and `data-disabled`, omits `href`, and prevents click navigation.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * A navigation link for a breadcrumb item.
 * Renders an `<a>` element by default and supports custom router links via `render`.
 */
export function BreadcrumbsLink(props: BreadcrumbsLinkProps): JSX.Element {
  const isCurrent = () => Boolean(props.current)
  const isDisabled = () => Boolean(props.disabled)

  const state: BreadcrumbsLinkState = {
    get current() {
      return isCurrent()
    },
    get disabled() {
      return isDisabled()
    },
  }

  const rest = omit(
    props,
    'current',
    'disabled',
    'href',
    'role',
    'aria-current',
    'aria-disabled',
    'onClick',
  )

  return (
    <Render
      defaultTag="a"
      state={state}
      href={isDisabled() ? undefined : props.href}
      role={props.role ?? (isDisabled() ? 'link' : undefined)}
      aria-current={props['aria-current'] ?? (isCurrent() ? 'page' : undefined)}
      aria-disabled={props['aria-disabled'] ?? (isDisabled() ? 'true' : undefined)}
      data-current={isCurrent() ? '' : undefined}
      data-disabled={isDisabled() ? '' : undefined}
      {...rest}
      onClick={(event) => {
        if (isDisabled()) {
          event.preventDefault()
          return
        }
        invokeHandlers(event, props.onClick)
      }}
    />
  )
}

export namespace BreadcrumbsLink {
  export type State = BreadcrumbsLinkState
  export type Props = BreadcrumbsLinkProps
}
