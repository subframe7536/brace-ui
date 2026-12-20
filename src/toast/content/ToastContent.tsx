import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { createElementRegistrationRef } from '../../internals/element-ref'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useToastRootContext } from '../root/ToastRootContext'

export interface ToastContentState extends Record<string, unknown> {
  /**
   * Whether the toast viewport is expanded.
   */
  expanded: boolean
  /**
   * Whether the toast is behind the frontmost toast in the stack.
   */
  behind: boolean
}

export interface ToastContentProps extends BaseUIComponentProps<'div', ToastContentState> {}

/**
 * A container for the contents of a toast.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastContent(props: ToastContentProps): JSX.Element {
  const rootCtx = useToastRootContext()
  const [contentRef] = createElementRegistrationRef<HTMLDivElement>((node) => {
    rootCtx.recalculateHeight()

    if (typeof ResizeObserver !== 'function' || typeof MutationObserver !== 'function') {
      return
    }

    const resizeObserver = new ResizeObserver(() => rootCtx.recalculateHeight())
    const mutationObserver = new MutationObserver(() => rootCtx.recalculateHeight())

    resizeObserver.observe(node)
    mutationObserver.observe(node, { childList: true, subtree: true, characterData: true })

    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
    }
  })

  const behind = () => rootCtx.visibleIndex() > 0

  const state: ToastContentState = {
    get expanded() {
      return rootCtx.expanded()
    },
    get behind() {
      return behind()
    },
  }

  const rest = omit(props, 'ref')

  return (
    <Render
      defaultTag="div"
      state={state}
      data-expanded={rootCtx.expanded()}
      data-behind={behind()}
      {...rest}
      ref={[props.ref, contentRef]}
    />
  )
}

export namespace ToastContent {
  export type State = ToastContentState
  export type Props = ToastContentProps
}
