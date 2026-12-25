import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'

export interface TooltipProviderContextValue {
  /**
   * Shared open delay in milliseconds.
   */
  delay: Accessor<number | undefined>
  /**
   * Shared close delay in milliseconds.
   */
  closeDelay: Accessor<number | undefined>
  /** A trigger session keeps the group active through the timeout following close. */
  current: TooltipSession | undefined
  reset: () => void
  cancelReset: () => void
  scheduleReset: (timeoutOverride?: number) => void
}

export interface TooltipSession {
  rootId: string
  isOpen: () => boolean
  setInstantPhase: (value: boolean) => void
  close: () => void
  closed: boolean
}

// Tooltips outside providers close each other, but never skip their opening delay.
export const documentSessions = new WeakMap<Document, TooltipSession>()

const [TooltipGroupProvider, useTooltipProviderContext] =
  createContextProvider<TooltipProviderContextValue>('TooltipProvider')

export { TooltipGroupProvider, useTooltipProviderContext }

export const useOptionalTooltipProviderContext = () => useTooltipProviderContext(true)
