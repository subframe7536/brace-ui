import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import * as DrawerBackdropCssVars from '../backdrop/DrawerBackdropCssVars'
import * as DrawerPopupCssVars from '../popup/DrawerPopupCssVars'
import { useDrawerProviderContext } from '../provider/DrawerProviderContext'

export interface DrawerIndentState extends Record<string, unknown> {
  /**
   * Whether any drawer within the nearest `<Drawer.Provider>` is open.
   */
  active: boolean
}

export interface DrawerIndentProps extends BaseUIComponentProps<'div', DrawerIndentState> {}

/**
 * A wrapper element intended to contain your app's main UI.
 * Applies `data-active` when any drawer within the nearest `<Drawer.Provider>` is open.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerIndent(props: DrawerIndentProps): JSX.Element {
  const providerContext = useDrawerProviderContext()
  const [el, setEl] = createSignal<HTMLElement>()

  const active = () => providerContext?.active() ?? false

  createEffect(
    () => ({ node: el(), store: providerContext?.visualStateStore }),
    ({ node, store }) => {
      if (!node || !store) {
        return
      }

      const syncVisualState = () => {
        const { swipeProgress, frontmostHeight } = store.getSnapshot()
        if (swipeProgress <= 0) {
          node.style.setProperty(DrawerBackdropCssVars.swipeProgress, '0')
        } else {
          node.style.setProperty(DrawerBackdropCssVars.swipeProgress, `${swipeProgress}`)
        }

        if (frontmostHeight <= 0) {
          node.style.removeProperty(DrawerPopupCssVars.height)
        } else {
          node.style.setProperty(DrawerPopupCssVars.height, `${frontmostHeight}px`)
        }
      }

      syncVisualState()
      const unsubscribe = store.subscribe(syncVisualState)
      return () => {
        unsubscribe()
        node.style.setProperty(DrawerBackdropCssVars.swipeProgress, '0')
        node.style.removeProperty(DrawerPopupCssVars.height)
      }
    },
  )

  const state: DrawerIndentState = {
    get active() {
      return active()
    },
  }

  const rest = omit(props, 'ref')

  return (
    <Render
      defaultTag="div"
      state={state}
      data-active={active()}
      data-inactive={!active()}
      {...rest}
      ref={[props.ref, (node) => setEl(node)]}
      baseStyle={{ [DrawerBackdropCssVars.swipeProgress]: '0' }}
    />
  )
}

export namespace DrawerIndent {
  export type State = DrawerIndentState
  export type Props = DrawerIndentProps
}
