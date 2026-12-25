import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import type { CompositeItem } from '../../internals/composite'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, ElementPropsOf } from '../../internals/types'
import { useNavigationMenuRootContext } from '../root/NavigationMenuRootContext'
import { useOptionalNavigationMenuCompositeContext } from '../utils/compositeContext'
import { useFocusOutClose } from '../utils/useFocusOutClose'

export interface NavigationMenuLinkState extends Record<string, unknown> {
  /**
   * Whether the link is the currently active page.
   */
  active: boolean
}

export interface NavigationMenuLinkProps extends BaseUIComponentProps<
  'a',
  NavigationMenuLinkState
> {
  /**
   * Whether the link is the currently active page.
   * @default false
   */
  active?: boolean | undefined
  /**
   * Whether to close the navigation menu when the link is clicked.
   * @default false
   */
  closeOnClick?: boolean | undefined
}

/**
 * A link in the navigation menu that can be used to navigate to a different page or section.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuLink(props: NavigationMenuLinkProps): JSX.Element {
  const root = useNavigationMenuRootContext()
  const composite = useOptionalNavigationMenuCompositeContext()
  const [linkElement, setLinkElement] = createSignal<HTMLElement>()

  const active = (): boolean => Boolean(props.active)
  const closeOnClick = (): boolean => Boolean(props.closeOnClick)

  const compositeItem: CompositeItem = {
    element: linkElement,
  }

  createEffect(linkElement, (el) => {
    if (!el || !composite) {
      return
    }
    return composite.registerItem(compositeItem)
  })

  const state: NavigationMenuLinkState = {
    get active() {
      return active()
    },
  }

  const handleClick = (event: MouseEvent): void => {
    if (untrack(closeOnClick)) {
      root.setValue(
        null,
        createChangeEventDetails(REASONS.linkPress, event, event.currentTarget as Element),
      )
    }
  }

  const handleFocus = (): void => {
    if (!composite) {
      return
    }
    const idx = untrack(composite.items).indexOf(compositeItem)
    if (idx > -1) {
      composite.setActiveIndex(idx)
    }
  }

  const handleBlur = useFocusOutClose()

  const rest = omit(props, 'active', 'closeOnClick', 'ref', 'onClick', 'onFocus', 'onBlur')

  return (
    <Render
      defaultTag="a"
      aria-current={active() ? 'page' : undefined}
      data-active={active()}
      {...rest}
      state={state}
      ref={[props.ref, (el) => setLinkElement(el as HTMLElement)]}
      onClick={composeHandlers(props.onClick, handleClick) as ElementPropsOf<'a'>['onClick']}
      onFocus={composeHandlers(props.onFocus, handleFocus) as ElementPropsOf<'a'>['onFocus']}
      onBlur={composeHandlers(props.onBlur, handleBlur) as ElementPropsOf<'a'>['onBlur']}
    />
  )
}

export namespace NavigationMenuLink {
  export type State = NavigationMenuLinkState
  export type Props = NavigationMenuLinkProps
}
