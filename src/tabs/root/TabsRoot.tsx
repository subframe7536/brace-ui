import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { createDomCollection } from '../../internals/composite'
import { createControllableValue } from '../../internals/controllable-value'
import { createChangeEventDetails } from '../../internals/event-details'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import {
  createSelectionProjection,
  createValueKeyMapper,
} from '../../internals/highlight-projection'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation as BaseOrientation } from '../../internals/types'
import type { TabsTabActivationDirection, TabsTabValue } from '../tab/TabsTab'

import { TabsRootContextProvider } from './TabsRootContext'
import type {
  TabsPanelRegistration,
  TabsRootContextValue,
  TabsTabRegistration,
} from './TabsRootContext'

export type TabsRootOrientation = BaseOrientation

export interface TabsRootState extends Record<string, unknown> {
  /**
   * The component orientation.
   */
  orientation: TabsRootOrientation
  /**
   * The direction used for tab activation.
   */
  tabActivationDirection: TabsTabActivationDirection
}

export type TabsRootChangeEventReason =
  | typeof REASONS.none
  | typeof REASONS.disabled
  | 'missing'
  | 'initial'

export type TabsRootChangeEventDetails = BaseUIChangeEventDetails<
  TabsRootChangeEventReason,
  { activationDirection: TabsTabActivationDirection }
>

export interface TabsRootProps extends BaseUIComponentProps<'div', TabsRootState> {
  /**
   * The value of the currently active `Tab`. Use when the component is controlled.
   * When the value is `null`, no Tab will be active.
   */
  value?: TabsTabValue | undefined
  /**
   * The default value. Use when the component is not controlled.
   * When the value is `null`, no Tab will be active.
   * @default 0
   */
  defaultValue?: TabsTabValue | undefined
  /**
   * The component orientation (layout flow direction).
   * @default 'horizontal'
   */
  orientation?: TabsRootOrientation | undefined
  /**
   * Callback invoked when new value is being set.
   *
   * The event `reason` is `'none'` for user-initiated changes, such as a click
   * or keyboard navigation; `'initial'` for the first automatic selection or
   * fallback in uncontrolled roots when `defaultValue` is omitted or
   * `undefined`, including when the implicit initial value is disabled or
   * missing; `'disabled'` for automatic fallback when the selected tab becomes
   * disabled in uncontrolled roots; or `'missing'` for automatic fallback when
   * the selected tab is removed, or when an explicit `defaultValue` never
   * matches a mounted tab in uncontrolled roots.
   *
   * For automatic changes, the selected value can be `null` when no enabled Tab
   * is available as a fallback.
   *
   * Automatic changes cannot be canceled; calling `eventDetails.cancel()` for
   * `'initial'`, `'disabled'`, or `'missing'` has no effect.
   */
  onValueChange?:
    | ((value: TabsTabValue, eventDetails: TabsRootChangeEventDetails) => void)
    | undefined
}

function computeActivationDirection(
  oldValue: TabsTabValue | null,
  newValue: TabsTabValue | null,
  orientation: TabsRootOrientation,
  tabsByValue: ReadonlyMap<TabsTabValue, TabsTabRegistration>,
): TabsTabActivationDirection {
  if (oldValue === undefined || oldValue === null || newValue === undefined || newValue === null) {
    return 'none'
  }

  const [positionProp, backward, forward] =
    orientation === 'horizontal'
      ? (['left', 'left', 'right'] as const)
      : (['top', 'up', 'down'] as const)

  const oldTab = untrack(() => tabsByValue.get(oldValue)?.element() ?? null)
  const newTab = untrack(() => tabsByValue.get(newValue)?.element() ?? null)

  if (oldTab === undefined || oldTab === null || newTab === undefined || newTab === null) {
    if (
      oldTab !== newTab &&
      (typeof oldValue === 'number' || typeof oldValue === 'string') &&
      typeof oldValue === typeof newValue
    ) {
      return newValue > oldValue ? forward : backward
    }
    return 'none'
  }

  const oldPosition = oldTab.getBoundingClientRect()[positionProp]
  const newPosition = newTab.getBoundingClientRect()[positionProp]

  if (newPosition < oldPosition) {
    return backward
  }
  if (newPosition > oldPosition) {
    return forward
  }

  return 'none'
}

/**
 * Groups the tabs and the corresponding panels.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsRoot(props: TabsRootProps): JSX.Element {
  const hasExplicitDefaultValueProp = untrack(() => props.defaultValue !== undefined)
  const initialDefaultValue: TabsTabValue = untrack(() =>
    props.defaultValue !== undefined ? props.defaultValue : 0,
  )

  const orientation = (): TabsRootOrientation => props.orientation ?? 'horizontal'
  const isControlled = (): boolean => props.value !== undefined

  const [value, setValue] = createControllableValue<TabsTabValue, TabsRootChangeEventDetails>({
    value: () => props.value,
    defaultValue: () => initialDefaultValue,
  })

  const tabsCollection = createDomCollection<TabsTabRegistration>()
  const panelsCollection = createDomCollection<TabsPanelRegistration>()

  const [mountedTabPanels, setMountedTabPanels] = createSignal<Map<TabsTabValue, string>>(new Map())

  let pendingDirection:
    | {
        from: TabsTabValue
        to: TabsTabValue
        orientation: BaseOrientation
        direction: TabsTabActivationDirection
      }
    | undefined
  let suppressDirectionForValue: { value: TabsTabValue } | undefined
  let shouldNotifyInitialValueChange = !hasExplicitDefaultValueProp
  let shouldHonorDisabledDefaultValue = hasExplicitDefaultValueProp
  let didRegisterTabs = false
  let lastKnownTabElement: HTMLElement | undefined

  const tabByValueMap = createMemo(() => {
    const map = new Map<TabsTabValue, TabsTabRegistration>()
    for (const tab of tabsCollection.items()) {
      const val = tab.value()
      if (!map.has(val)) {
        map.set(val, tab)
      }
    }
    return map
  })

  // Derive activation direction synchronously so Tabs.Panel sees the updated
  // direction on its initial render alongside data-starting-style / data-ending-style.
  const activationDirectionState = createMemo<{
    previousValue: TabsTabValue
    direction: TabsTabActivationDirection
  }>((prev) => {
    const currentValue = value()
    const currentOrientation = orientation()
    const tabsByValue = tabByValueMap()

    if (!prev) {
      return {
        previousValue: currentValue,
        direction: 'none',
      }
    }

    if (suppressDirectionForValue && Object.is(suppressDirectionForValue.value, currentValue)) {
      suppressDirectionForValue = undefined
      pendingDirection = undefined
      return {
        previousValue: currentValue,
        direction: 'none',
      }
    }

    if (Object.is(prev.previousValue, currentValue)) {
      return prev
    }

    let direction: TabsTabActivationDirection
    if (
      pendingDirection &&
      Object.is(pendingDirection.from, prev.previousValue) &&
      Object.is(pendingDirection.to, currentValue) &&
      pendingDirection.orientation === currentOrientation
    ) {
      direction = pendingDirection.direction
      pendingDirection = undefined
    } else {
      pendingDirection = undefined
      direction = computeActivationDirection(
        prev.previousValue,
        currentValue,
        currentOrientation,
        tabsByValue,
      )
    }

    const incomplete =
      prev.previousValue !== undefined &&
      prev.previousValue !== null &&
      currentValue !== undefined &&
      currentValue !== null &&
      untrack(() => tabsByValue.get(currentValue)?.element() ?? null) === null

    return {
      previousValue: incomplete ? prev.previousValue : currentValue,
      direction,
    }
  })

  const tabActivationDirection = (): TabsTabActivationDirection =>
    activationDirectionState().direction

  const onValueChange = (
    newValue: TabsTabValue,
    eventDetails: TabsRootChangeEventDetails,
  ): void => {
    const currentValue = untrack(value)
    const currentOrientation = untrack(orientation)
    const activationDirection = computeActivationDirection(
      currentValue,
      newValue,
      currentOrientation,
      untrack(tabByValueMap),
    )

    eventDetails.activationDirection = activationDirection

    untrack(() => props.onValueChange?.(newValue, eventDetails))

    if (eventDetails.isCanceled) {
      return
    }

    if (!isControlled() || Object.is(untrack(value), newValue)) {
      pendingDirection = {
        from: currentValue,
        to: newValue,
        orientation: currentOrientation,
        direction: activationDirection,
      }
    } else {
      pendingDirection = undefined
    }
    setValue(() => newValue)
  }

  const notifyAutomaticValueChange = (
    nextValue: TabsTabValue,
    reason: TabsRootChangeEventReason,
  ): void => {
    untrack(() =>
      props.onValueChange?.(
        nextValue,
        createChangeEventDetails(reason, undefined, undefined, {
          activationDirection: 'none' as TabsTabActivationDirection,
        }),
      ),
    )
  }

  // Uncontrolled roots own automatic fallback when the selected tab is disabled or missing.
  createEffect(
    () => {
      if (isControlled()) {
        return null
      }
      const currentTabs = tabsCollection.items()
      const currentValue = untrack(value)
      const count = currentTabs.length
      let firstElement: HTMLElement | undefined
      let hasSelected = false
      let selectedDisabled = false
      let hasFirstEnabled = false
      let firstEnabledTabValue: TabsTabValue | undefined

      for (let i = 0; i < count; i += 1) {
        const tab = currentTabs[i]!
        const tabVal = tab.value()
        const tabDisabled = tab.disabled()
        const tabEl = tab.element()
        if (i === 0) {
          firstElement = tabEl
        }
        if (!hasSelected && tabVal === currentValue) {
          hasSelected = true
          selectedDisabled = tabDisabled
        }
        if (!hasFirstEnabled && !tabDisabled) {
          hasFirstEnabled = true
          firstEnabledTabValue = tabVal
        }
      }

      return {
        count,
        currentValue,
        firstElement,
        hasSelected,
        selectedDisabled,
        hasFirstEnabled,
        firstEnabledTabValue,
      }
    },
    (snapshot) => {
      if (!snapshot) {
        return
      }

      const {
        count,
        currentValue,
        firstElement,
        hasSelected,
        selectedDisabled,
        hasFirstEnabled,
        firstEnabledTabValue,
      } = snapshot

      const commitAutomaticValueChange = (
        fallbackValue: TabsTabValue,
        fallbackReason: TabsRootChangeEventReason,
      ): void => {
        suppressDirectionForValue = { value: fallbackValue }
        pendingDirection = undefined
        setValue(() => fallbackValue)
        notifyAutomaticValueChange(fallbackValue, fallbackReason)
        shouldNotifyInitialValueChange = false
      }

      if (count === 0) {
        if (didRegisterTabs && currentValue !== null && !lastKnownTabElement?.isConnected) {
          commitAutomaticValueChange(null, 'missing')
        }
        return
      }

      didRegisterTabs = true
      lastKnownTabElement = firstElement

      const selectionIsDisabled = selectedDisabled
      const selectionIsMissing = !hasSelected && currentValue !== null

      if (!selectionIsDisabled && Object.is(currentValue, initialDefaultValue)) {
        shouldHonorDisabledDefaultValue = false
      }

      if (
        shouldHonorDisabledDefaultValue &&
        selectionIsDisabled &&
        Object.is(currentValue, initialDefaultValue)
      ) {
        return
      }

      const notifyInitial = shouldNotifyInitialValueChange

      if (selectionIsDisabled || selectionIsMissing) {
        const fallbackValue: TabsTabValue = hasFirstEnabled ? firstEnabledTabValue! : null

        if (Object.is(currentValue, fallbackValue)) {
          shouldNotifyInitialValueChange = false
          return
        }

        let fallbackReason: TabsRootChangeEventReason = 'missing'
        if (notifyInitial) {
          fallbackReason = 'initial'
        } else if (selectionIsDisabled) {
          fallbackReason = REASONS.disabled
        }

        commitAutomaticValueChange(fallbackValue, fallbackReason)
        return
      }

      if (notifyInitial && hasSelected) {
        notifyAutomaticValueChange(currentValue, 'initial')
        shouldNotifyInitialValueChange = false
      }
    },
  )

  const registerMountedTabPanel = (panelValue: TabsTabValue, panelId: string): (() => void) => {
    setMountedTabPanels((prev) => {
      const next = new Map(prev)
      next.set(panelValue, panelId)
      return next
    })

    return () => {
      setMountedTabPanels((prev) => {
        if (prev.get(panelValue) !== panelId) {
          return prev
        }
        const next = new Map(prev)
        next.delete(panelValue)
        return next
      })
    }
  }

  const getTabElementBySelectedValue = (selectedValue: TabsTabValue): HTMLElement | null =>
    tabByValueMap().get(selectedValue)?.element() ?? null

  const getTabPanelIdByValue = (tabValue: TabsTabValue): string | undefined =>
    mountedTabPanels().get(tabValue)

  const getTabIdByPanelValue = (tabPanelValue: TabsTabValue): string | undefined =>
    tabByValueMap().get(tabPanelValue)?.id()

  const getPanelIndex = (item: TabsPanelRegistration): number =>
    panelsCollection.items().indexOf(item)

  const getTabValueKey = createValueKeyMapper()
  const resolveTabSelectionKey = (tabValue: TabsTabValue): PropertyKey | undefined => {
    if (typeof tabValue === 'number' && Number.isNaN(tabValue)) {
      return undefined
    }
    return getTabValueKey(tabValue === 0 ? 0 : tabValue)
  }
  const selectedTabKeys = createMemo<ReadonlySet<PropertyKey>>(() => {
    const nextKey = resolveTabSelectionKey(value())
    return nextKey === undefined ? new Set<PropertyKey>() : new Set<PropertyKey>([nextKey])
  })
  const tabSelectionProjection = createSelectionProjection(selectedTabKeys)

  const isTabSelected = (tabValue: TabsTabValue): boolean =>
    tabSelectionProjection.isSelected(resolveTabSelectionKey(tabValue))

  const useTabSelected = (getTabValue: Accessor<TabsTabValue>): Accessor<boolean> =>
    tabSelectionProjection.useSelected(() => resolveTabSelectionKey(getTabValue()))

  const contextValue: TabsRootContextValue = {
    value,
    isTabSelected,
    useTabSelected,
    onValueChange,
    orientation,
    tabActivationDirection,
    tabs: tabsCollection.items,
    tabsCollection,
    registerTab: tabsCollection.registerItem,
    getTabElementBySelectedValue,
    getTabIdByPanelValue,
    getTabPanelIdByValue,
    registerMountedTabPanel,
    registerPanel: panelsCollection.registerItem,
    getPanelIndex,
  }

  const state: TabsRootState = {
    get orientation() {
      return orientation()
    },
    get tabActivationDirection() {
      return tabActivationDirection()
    },
  }

  const rest = omit(props, 'value', 'defaultValue', 'orientation', 'onValueChange', 'ref')

  return (
    <TabsRootContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        data-orientation={orientation()}
        data-activation-direction={tabActivationDirection()}
        {...rest}
        ref={props.ref}
      />
    </TabsRootContextProvider>
  )
}

export namespace TabsRoot {
  export type State = TabsRootState
  export type Props = TabsRootProps
  export type Orientation = TabsRootOrientation
  export type ChangeEventReason = TabsRootChangeEventReason
  export type ChangeEventDetails = TabsRootChangeEventDetails
}
