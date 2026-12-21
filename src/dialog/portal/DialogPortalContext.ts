import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'

export interface DialogPortalContextValue {
  readonly keepMounted: boolean
  readonly portalNode?: Accessor<HTMLElement | undefined>
}

export const [DialogPortalProvider, useDialogPortalContext] =
  createContextProvider<DialogPortalContextValue>('DialogPortal')
