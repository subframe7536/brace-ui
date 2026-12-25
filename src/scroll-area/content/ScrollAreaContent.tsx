import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { SCROLL_AREA_CONTENT_CLASS_NAME } from '../constants'
import type { ScrollAreaRootState } from '../root/ScrollAreaRoot'
import { useScrollAreaRootContext } from '../root/ScrollAreaRootContext'
import { useScrollAreaViewportContext } from '../viewport/ScrollAreaViewportContext'

export interface ScrollAreaContentState extends ScrollAreaRootState {}

export interface ScrollAreaContentProps extends BaseUIComponentProps<
  'div',
  ScrollAreaContentState
> {}

/**
 * A container for the content of the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaContent(props: ScrollAreaContentProps): JSX.Element {
  const { computeThumbPosition } = useScrollAreaViewportContext()
  const root = useScrollAreaRootContext()

  const [contentEl, setContentEl] = createSignal<HTMLDivElement | null>(null)
  const computeOnInitialResize = untrack(root.hasMeasuredScrollbar)

  createEffect(
    () => contentEl(),
    (el) => {
      if (typeof ResizeObserver === 'undefined' || !el) {
        return
      }

      let hasInitialized = false
      const resizeObserver = new ResizeObserver(() => {
        if (!hasInitialized) {
          hasInitialized = true
          if (!computeOnInitialResize) {
            return
          }
        }

        computeThumbPosition()
      })

      resizeObserver.observe(el)

      return () => {
        resizeObserver.disconnect()
      }
    },
  )

  const rest = omit(props, 'ref')

  return (
    <Render
      defaultTag="div"
      state={root.viewportState}
      role="presentation"
      data-scrolling={root.scrollingX() || root.scrollingY()}
      data-has-overflow-x={!root.hiddenState().x}
      data-has-overflow-y={!root.hiddenState().y}
      data-overflow-x-start={root.overflowEdges().xStart}
      data-overflow-x-end={root.overflowEdges().xEnd}
      data-overflow-y-start={root.overflowEdges().yStart}
      data-overflow-y-end={root.overflowEdges().yEnd}
      {...rest}
      ref={[
        props.ref,
        (el) => {
          setContentEl(el)
        },
      ]}
      baseClass={SCROLL_AREA_CONTENT_CLASS_NAME}
      baseStyle={{
        'min-width': '100%',
        display: 'table',
      }}
    />
  )
}

export namespace ScrollAreaContent {
  export type State = ScrollAreaContentState
  export type Props = ScrollAreaContentProps
}
