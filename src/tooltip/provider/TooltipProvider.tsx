import type { JSX } from '@solidjs/web'
import { createEffect, onCleanup } from 'solid-js'

import { createTimeout } from '../../internals/timeout-manager'

import { TooltipGroupProvider } from './TooltipProviderContext'
import type { TooltipProviderContextValue } from './TooltipProviderContext'

export interface TooltipProviderState {}

export interface TooltipProviderProps {
  children?: JSX.Element
  /**
   * How long to wait before opening the tooltip on hover. Specified in milliseconds.
   */
  delay?: number | undefined
  /**
   * How long to wait before closing a tooltip. Specified in milliseconds.
   */
  closeDelay?: number | undefined
  /**
   * Another tooltip will open instantly if the previous tooltip
   * is closed within this timeout. Specified in milliseconds.
   * @default 400
   */
  timeout?: number | undefined
}

/**
 * Provides a shared delay for multiple tooltips. The grouping logic ensures that
 * once a tooltip becomes visible, the adjacent tooltips will be shown instantly.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function TooltipProvider(props: TooltipProviderProps): JSX.Element {
  const cooldownTimer = createTimeout()
  const group: TooltipProviderContextValue = {
    delay: () => props.delay,
    closeDelay: () => props.closeDelay,
    current: undefined,
    reset() {
      cooldownTimer.clear()
      group.current = undefined
    },
    cancelReset: cooldownTimer.clear,
    scheduleReset(timeoutOverride?: number) {
      const timeout = timeoutOverride ?? props.timeout ?? 400
      if (timeout > 0) {
        cooldownTimer.start(timeout, group.reset)
      } else {
        group.reset()
      }
    },
  }
  createEffect(
    () => props.timeout ?? 400,
    (timeout) => {
      if (group.current?.closed) {
        group.scheduleReset(timeout)
      }
    },
  )
  onCleanup(group.reset)

  return <TooltipGroupProvider value={group}>{props.children}</TooltipGroupProvider>
}

export namespace TooltipProvider {
  export type State = TooltipProviderState
  export type Props = TooltipProviderProps
}
