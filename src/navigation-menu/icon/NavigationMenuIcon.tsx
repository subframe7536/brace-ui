import type { JSX } from '@solidjs/web'
import { merge } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useNavigationMenuItemContext } from '../item/NavigationMenuItemContext'
import { useNavigationMenuRootContext } from '../root/NavigationMenuRootContext'

export interface NavigationMenuIconState extends Record<string, unknown> {
  /**
   * Whether the navigation menu is open and the item is active.
   */
  open: boolean
}

export interface NavigationMenuIconProps extends BaseUIComponentProps<
  'span',
  NavigationMenuIconState
> {}

/**
 * An icon that indicates that the trigger button opens a menu.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuIcon(props: NavigationMenuIconProps): JSX.Element {
  const item = useNavigationMenuItemContext()
  const root = useNavigationMenuRootContext()

  const isActiveItem = (): boolean => root.open() && root.value() === item.value()

  const state: NavigationMenuIconState = {
    get open() {
      return isActiveItem()
    },
  }

  const merged = merge({ children: '▼' }, props)

  return (
    <Render
      defaultTag="span"
      state={state}
      aria-hidden="true"
      data-popup-open={isActiveItem()}
      {...merged}
    />
  )
}

export namespace NavigationMenuIcon {
  export type State = NavigationMenuIconState
  export type Props = NavigationMenuIconProps
}
