import type { Accessor } from 'solid-js'

import { createContextProvider } from '../../internals/create-context-provider'

export interface PopoverPortalContextValue {
  keepMounted: Accessor<boolean>
  portalDocument?: Accessor<Document | undefined>
}

const [PopoverPortalProvider, usePopoverPortalContext] =
  createContextProvider<PopoverPortalContextValue>('PopoverPortal')

export { PopoverPortalProvider, usePopoverPortalContext }
