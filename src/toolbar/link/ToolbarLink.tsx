import type { JSX } from '@solidjs/web'
import { createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import type { ToolbarRoot } from '../root/ToolbarRoot'
import { useToolbarCompositeItem, useToolbarRootContext } from '../root/ToolbarRootContext'

export interface ToolbarLinkState extends Record<string, unknown> {
  /**
   * The component orientation.
   */
  orientation: ToolbarRoot.Orientation
}

export interface ToolbarLinkProps extends BaseUIComponentProps<'a', ToolbarLinkState> {}

/**
 * A link component.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarLink(props: ToolbarLinkProps): JSX.Element {
  const rootContext = useToolbarRootContext()

  const orientation = () => rootContext.orientation()

  const [linkElement, setLinkElement] = createSignal<HTMLElement | null>(null)

  const { tabIndex } = useToolbarCompositeItem(
    linkElement,
    // Links cannot be disabled, but they still occupy a focusable composite item slot.
    () => false,
    () => props.tabindex,
  )

  const state: ToolbarLinkState = {
    get orientation() {
      return orientation()
    },
  }

  const rest = omit(props, 'ref', 'tabindex')

  return (
    <Render
      defaultTag="a"
      data-orientation={orientation()}
      tabindex={tabIndex()}
      {...rest}
      state={state}
      ref={[props.ref, (el) => setLinkElement(el as HTMLElement)]}
    />
  )
}

export namespace ToolbarLink {
  export type State = ToolbarLinkState
  export type Props = ToolbarLinkProps
}
