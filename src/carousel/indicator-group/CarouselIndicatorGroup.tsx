import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { useCarouselRootContext } from '../root/CarouselRootContext'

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
   * The zero-based index of the currently active slide.
   */
  index: number
  /**
   * The total number of slides participating in navigation.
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
      return root.index()
    },
    get count() {
      return root.count()
    },
  }

  const rest = omit(props, 'aria-label')

  return (
    <Render
      defaultTag="div"
      state={state}
      role="group"
      aria-label={props['aria-label'] ?? 'Choose a slide to display'}
      data-orientation={root.orientation()}
      data-disabled={root.disabled() ? '' : undefined}
      {...rest}
    />
  )
}

export namespace CarouselIndicatorGroup {
  export type State = CarouselIndicatorGroupState
  export type Props = CarouselIndicatorGroupProps
}
