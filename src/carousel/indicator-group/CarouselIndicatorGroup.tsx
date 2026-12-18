import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { createCompositeNavigation } from '../../internals/composite'
import { useDirection } from '../../internals/direction-context'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { useCarouselRootContext } from '../root/CarouselRootContext'

import { IndicatorGroupProvider } from './CarouselIndicatorGroupContext'
import type { IndicatorRegistration } from './CarouselIndicatorGroupContext'

export interface CarouselIndicatorGroupState extends Record<string, unknown> {
  /**
   * The layout and scrolling orientation of the carousel.
   */
  orientation: Orientation
  /**
   * Whether the carousel is disabled.
   */
  disabled: boolean
  /**
   * The zero-based index of the currently active page.
   */
  index: number
  /**
   * The total number of navigation pages.
   */
  count: number
}

export interface CarouselIndicatorGroupProps extends BaseUIComponentProps<
  'div',
  CarouselIndicatorGroupState
> {}

/**
 * Container grouping `Carousel.Indicator` pagination controls.
 * Renders a `<div>` element with `role="group"`.
 */
export function CarouselIndicatorGroup(props: CarouselIndicatorGroupProps): JSX.Element {
  const root = useCarouselRootContext()

  const state: CarouselIndicatorGroupState = {
    get orientation() {
      return root.orientation()
    },
    get disabled() {
      return root.disabled()
    },
    get index() {
      return root.indicatorPage()
    },
    get count() {
      return root.pages().length
    },
  }

  const direction = useDirection()
  const rest = omit(props, 'aria-label', 'onKeyDown')
  const composite = createCompositeNavigation<IndicatorRegistration>({
    orientation: root.orientation,
    direction,
    defaultActiveIndex: (items) => items.findIndex((item) => item.page() === root.indicatorPage()),
  })
  const navigate = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.shiftKey || root.disabled()) {
      return
    }
    if (composite.handleKeyDown(event)) {
      const target = composite.items().find((item) => item.element() === document.activeElement)
      if (target) {
        root.scrollTo(root.pages()[target.page()] ?? 0, 'keyboard', event, target.element())
      }
    }
  }
  return (
    <IndicatorGroupProvider value={composite}>
      <Render
        defaultTag="div"
        state={state}
        onKeyDown={composeHandlers(props.onKeyDown, navigate)}
        role="group"
        aria-label={props['aria-label'] ?? 'Choose a slide to display'}
        data-orientation={root.orientation()}
        data-disabled={root.disabled() ? '' : undefined}
        {...rest}
      />
    </IndicatorGroupProvider>
  )
}

export namespace CarouselIndicatorGroup {
  export type State = CarouselIndicatorGroupState
  export type Props = CarouselIndicatorGroupProps
}
