import type { JSX } from '@solidjs/web'
import { Show, createEffect, omit, onCleanup } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useScrollAreaRootContext } from '../root/ScrollAreaRootContext'

export interface ScrollAreaCornerState extends Record<string, unknown> {}

export interface ScrollAreaCornerProps extends BaseUIComponentProps<'div', ScrollAreaCornerState> {
  /**
   * Whether to keep the corner element in the DOM when hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
}

/**
 * A small rectangular area that appears at the intersection of horizontal and vertical scrollbars.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function ScrollAreaCorner(props: ScrollAreaCornerProps): JSX.Element {
  const root = useScrollAreaRootContext()

  let cornerEl: HTMLDivElement | null = null
  const keepMounted = (): boolean => Boolean(props.keepMounted)
  const isHidden = (): boolean => root.scrollbarMode() === 'native' || root.hiddenState().corner
  const shouldRender = (): boolean => keepMounted() || !isHidden()

  createEffect(shouldRender, (rendered) => {
    if (!rendered && cornerEl && root.getCornerElement() === cornerEl) {
      root.setCornerElement(null)
    }
  })

  onCleanup(() => {
    if (cornerEl && root.getCornerElement() === cornerEl) {
      root.setCornerElement(null)
    }
  })

  const baseStyle = (): JSX.CSSProperties | undefined => {
    const size = root.cornerSize()
    const baseStyle: JSX.CSSProperties = {
      position: 'absolute',
      bottom: 0,
      'inset-inline-end': 0,
      width: `${size.width}px`,
      height: `${size.height}px`,
    }
    return baseStyle
  }

  const rest = omit(props, 'ref', 'keepMounted')

  return (
    <Show when={shouldRender()}>
      <Render
        defaultTag="div"
        aria-hidden="true"
        hidden={keepMounted() && isHidden() ? true : undefined}
        {...rest}
        ref={[
          props.ref,
          (el) => {
            cornerEl = el as HTMLDivElement
            root.setCornerElement(cornerEl)
          },
        ]}
        baseStyle={baseStyle()}
      />
    </Show>
  )
}

export namespace ScrollAreaCorner {
  export type State = ScrollAreaCornerState
  export type Props = ScrollAreaCornerProps
}
