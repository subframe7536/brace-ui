import type { Accessor } from 'solid-js'

import type { CompositeItem, DomCollection } from '../../internals/composite'
import { createContextProvider } from '../../internals/create-context-provider'
import type { TabsTabActivationDirection, TabsTabValue } from '../tab/TabsTab'

import type { TabsRootChangeEventDetails, TabsRootOrientation } from './TabsRoot'

export interface TabsTabRegistration extends CompositeItem {
  disabled: Accessor<boolean>
  id: Accessor<string | undefined>
  value: Accessor<TabsTabValue>
}

export interface TabsPanelRegistration extends CompositeItem {}

export interface TabsRootContextValue {
  /**
   * The currently active tab's value.
   */
  value: Accessor<TabsTabValue>
  /**
   * Checks whether the given tab value is currently active.
   */
  isTabSelected: (tabValue: TabsTabValue) => boolean
  /**
   * O(1) reactive per-tab selection accessor with automatic cleanup.
   */
  useTabSelected: (getTabValue: Accessor<TabsTabValue>) => Accessor<boolean>
  /**
   * Callback for setting new value.
   */
  onValueChange: (value: TabsTabValue, eventDetails: TabsRootChangeEventDetails) => void
  /**
   * The component orientation (layout flow direction).
   */
  orientation: Accessor<TabsRootOrientation>
  /**
   * The position of the active tab relative to the previously active tab.
   */
  tabActivationDirection: Accessor<TabsTabActivationDirection>
  /**
   * Registered tabs in DOM order.
   */
  tabs: Accessor<Array<TabsTabRegistration>>
  /**
   * Shared DOM-ordered collection of registered Tabs.
   */
  tabsCollection: DomCollection<TabsTabRegistration>
  /**
   * Registers a Tab element with the Root for value lookup, activation direction, and aria-labelledby.
   */
  registerTab: (item: TabsTabRegistration) => () => void
  /**
   * Gets the element of the Tab with the given value.
   */
  getTabElementBySelectedValue: (selectedValue: TabsTabValue) => HTMLElement | null
  /**
   * Gets the `id` attribute of the Tab that corresponds to the given TabPanel value.
   */
  getTabIdByPanelValue: (panelValue: TabsTabValue) => string | undefined
  /**
   * Gets the `id` attribute of the TabPanel that corresponds to the given Tab value.
   */
  getTabPanelIdByValue: (tabValue: TabsTabValue) => string | undefined
  /**
   * Registers a mounted TabPanel's ID for its value, returning a cleanup function.
   */
  registerMountedTabPanel: (panelValue: TabsTabValue, panelId: string) => () => void
  /**
   * Registers a TabPanel in DOM order for computing `data-index`.
   */
  registerPanel: (item: TabsPanelRegistration) => () => void
  /**
   * Returns the DOM-ordered index of a registered TabPanel, or `-1` if not yet registered.
   */
  getPanelIndex: (item: TabsPanelRegistration) => number
}

export const [TabsRootContextProvider, useTabsRootContext] =
  createContextProvider<TabsRootContextValue>('TabsRoot')
