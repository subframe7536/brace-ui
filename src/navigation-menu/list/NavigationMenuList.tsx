import type { JSX } from '@solidjs/web'
import { Show, omit, untrack } from 'solid-js'

import { createCompositeNavigation } from '../../internals/composite'
import { useDirection } from '../../internals/direction-context'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, ElementPropsOf } from '../../internals/types'
import { useNavigationMenuRootContext } from '../root/NavigationMenuRootContext'
import { NavigationMenuCompositeProvider } from '../utils/compositeContext'

export interface NavigationMenuListState extends Record<string, unknown> {
  /**
   * If `true`, the popup is open.
   */
  open: boolean
}

export interface NavigationMenuListProps extends BaseUIComponentProps<
  'ul',
  NavigationMenuListState
> {}

/**
 * Contains a list of navigation menu items.
 * Renders a `<ul>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuList(props: NavigationMenuListProps): JSX.Element {
  const root = useNavigationMenuRootContext()
  const direction = useDirection()

  const composite = createCompositeNavigation({
    orientation: root.orientation,
    direction,
    loop: () => false,
    manageFocus: () => true,
  })

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.currentTarget && !event.composedPath().includes(event.currentTarget)) {
      return
    }
    if (root.nested()) {
      return
    }

    if (!event.defaultPrevented) {
      composite.handleKeyDown(event)
    }

    // Block propagation even when the end of the list is reached.
    const orientation = untrack(root.orientation)
    const shouldStop =
      (orientation === 'horizontal' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) ||
      (orientation === 'vertical' && (event.key === 'ArrowUp' || event.key === 'ArrowDown'))

    if (shouldStop) {
      event.stopPropagation()
    }
  }

  const state: NavigationMenuListState = {
    get open() {
      return root.open()
    },
  }

  const rest = omit(props, 'ref', 'onKeyDown')

  const renderList = (): JSX.Element => (
    <Render
      defaultTag="ul"
      data-base-ui-composite-root=""
      state={state}
      data-open={root.open()}
      {...rest}
      ref={props.ref}
      onKeyDown={
        composeHandlers(props.onKeyDown, handleKeyDown) as ElementPropsOf<'ul'>['onKeyDown']
      }
    />
  )

  // When nested, skip providing a new composite context so triggers participate
  // in the parent Content's composite navigation context.
  return (
    <Show when={!root.nested()} fallback={renderList()}>
      <NavigationMenuCompositeProvider value={composite}>
        {renderList()}
      </NavigationMenuCompositeProvider>
    </Show>
  )
}

export namespace NavigationMenuList {
  export type State = NavigationMenuListState
  export type Props = NavigationMenuListProps
}
