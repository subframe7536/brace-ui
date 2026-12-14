import type { Accessor } from 'solid-js'

import { createContextProvider } from '../internals/create-context-provider'
import type { MenuRootChangeEventReason, MenuRootOrientation } from '../menu/root/MenuRootContext'

export interface MenubarTriggerEntry {
  id: string
  menuKey: object
  element: Accessor<HTMLElement | undefined>
  disabled: Accessor<boolean>
  openMenu: (reason: MenuRootChangeEventReason, event?: Event) => void
  closeMenu: (reason: MenuRootChangeEventReason, event?: Event) => void
}

export interface MenubarContextValue {
  modal: Accessor<boolean>
  disabled: Accessor<boolean>
  orientation: Accessor<MenuRootOrientation>
  loopFocus: Accessor<boolean>
  contentElement: Accessor<HTMLElement | undefined>
  hasSubmenuOpen: Accessor<boolean>
  rootId: Accessor<string>
  registerTrigger: (entry: MenubarTriggerEntry) => () => void
  getTriggerTabIndex: (id: string) => 0 | -1
  setActiveTriggerId: (id: string) => void
  navigateTriggers: (
    fromElement: HTMLElement | undefined,
    direction: 'next' | 'prev' | 'first' | 'last',
    openNext: boolean,
    event?: Event,
  ) => void
  onSubmenuOpenChange: (
    menuKey: object,
    open: boolean,
    reason: MenuRootChangeEventReason,
    event?: Event,
  ) => void
}

const [MenubarProvider, useMenubarContext] = createContextProvider<MenubarContextValue>('Menubar')

export { MenubarProvider, useMenubarContext }

export const useOptionalMenubarContext = () => useMenubarContext(true)
