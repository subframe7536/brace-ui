import type { JSX } from '@solidjs/web'
import { Show, createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { Render } from '../../internals/render'
import { createTimeout } from '../../internals/timeout-manager'
import type { BaseUIComponentProps } from '../../internals/types'
import type { AvatarRootState } from '../root/AvatarRoot'
import { useAvatarRootContext } from '../root/AvatarRootContext'

export interface AvatarFallbackState extends AvatarRootState {}

export interface AvatarFallbackProps extends BaseUIComponentProps<'span', AvatarFallbackState> {
  /**
   * How long to wait before showing the fallback. Specified in milliseconds.
   *
   * @default 0
   */
  delay?: number | undefined
  /**
   * Whether to keep the fallback element in the DOM when hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
}

/**
 * Rendered when the image fails to load or when no image is provided.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Avatar](https://base-ui.com/react/components/avatar)
 */
export function AvatarFallback(props: AvatarFallbackProps): JSX.Element {
  const { imageLoadingStatus } = useAvatarRootContext()
  const delay = () => props.delay ?? 0
  const [timerPassed, setTimerPassed] = createSignal(false)
  // Once the fallback is shown without a delay, keep it visible. Otherwise a later
  // change from no delay to a number would re-hide an already-visible fallback.
  const hasBeenImmediate = createMemo<boolean>((prev) => Boolean(prev) || delay() <= 0)
  const delayPassed = () => timerPassed() || hasBeenImmediate()
  const timeout = createTimeout()

  createEffect(delay, (currentDelay) => {
    if (currentDelay > 0 && !untrack(delayPassed)) {
      timeout.start(currentDelay, () => setTimerPassed(true))
    }

    return () => {
      timeout.clear()
    }
  })

  const state: AvatarFallbackState = {
    get imageLoadingStatus() {
      return imageLoadingStatus()
    },
  }

  const shouldRender = () => imageLoadingStatus() !== 'loaded' && (delay() === 0 || delayPassed())

  const keepMounted = () => Boolean(props.keepMounted)
  const rest = omit(props, 'delay', 'keepMounted')

  return (
    <Show when={keepMounted() || shouldRender()}>
      <Render
        defaultTag="span"
        state={state}
        hidden={keepMounted() && !shouldRender() ? true : undefined}
        {...rest}
      />
    </Show>
  )
}

export namespace AvatarFallback {
  export type State = AvatarFallbackState
  export type Props = AvatarFallbackProps
}
