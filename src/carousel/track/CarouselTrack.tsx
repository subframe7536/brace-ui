import type { JSX } from '@solidjs/web'
import { createEffect } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import { useCarouselRootContext } from '../root/CarouselRootContext'

export interface CarouselTrackState extends Record<string, unknown> {
  /**
   * The layout and scrolling orientation of the carousel.
   */
  orientation: Orientation
  /**
   * Whether the carousel is disabled.
   */
  disabled: boolean
  /**
   * Whether the user is currently dragging the carousel viewport.
   */
  dragging: boolean
}

export interface CarouselTrackProps extends BaseUIComponentProps<'div', CarouselTrackState> {}

/**
 * Container holding the carousel slides along the active orientation axis.
 * Renders a `<div>` element.
 */
export function CarouselTrack(props: CarouselTrackProps): JSX.Element {
  const root = useCarouselRootContext()

  createEffect(
    () => props.id,
    (id) => {
      root.setTrackId(typeof id === 'string' ? id : undefined)
    },
  )
  const state: CarouselTrackState = {
    get orientation() {
      return root.orientation()
    },
    get disabled() {
      return root.disabled()
    },
    get dragging() {
      return root.dragging()
    },
  }

  const baseStyle = (): JSX.CSSProperties => ({
    display: 'flex',
    'flex-direction': root.orientation() === 'horizontal' ? 'row' : 'column',
  })

  return (
    <Render
      defaultTag="div"
      state={state}
      id={root.trackId()}
      aria-live={root.playing() ? 'off' : 'polite'}
      aria-atomic="false"
      baseStyle={baseStyle()}
      data-orientation={root.orientation()}
      data-disabled={root.disabled() ? '' : undefined}
      data-dragging={root.dragging() ? '' : undefined}
      {...props}
    />
  )
}

export namespace CarouselTrack {
  export type State = CarouselTrackState
  export type Props = CarouselTrackProps
}
