import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit } from 'solid-js'

import { createCompositeNavigation, scrollIntoViewIfNeeded } from '../../internals/composite'
import { useDirection } from '../../internals/direction-context'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, ElementPropsOf } from '../../internals/types'
import type { TabsRootState } from '../root/TabsRoot'
import { useTabsRootContext } from '../root/TabsRootContext'
import type { TabsTabRegistration } from '../root/TabsRootContext'

import { TabsListContextProvider } from './TabsListContext'
import type { TabsListContextValue } from './TabsListContext'

export interface TabsListState extends TabsRootState {}

export interface TabsListProps extends BaseUIComponentProps<'div', TabsListState> {
  /**
   * Whether to automatically change the active tab on arrow key focus.
   * Otherwise, tabs will be activated using `<kbd>Enter</kbd>` or `<kbd>Space</kbd>` key press.
   * @default false
   */
  activateOnFocus?: boolean | undefined
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Whether keyboard navigation skips disabled tabs.
   * @default false
   */
  skipDisabled?: boolean | undefined
}

/**
 * Groups the individual tab buttons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsList(props: TabsListProps): JSX.Element {
  const root = useTabsRootContext()
  const direction = useDirection()

  const activateOnFocus = (): boolean => Boolean(props.activateOnFocus)
  const loopFocus = (): boolean => props.loopFocus ?? true
  const skipDisabled = (): boolean => Boolean(props.skipDisabled)

  const [tabsListElement, setTabsListElement] = createSignal<HTMLDivElement | null>(null)

  const indicatorUpdateListeners = new Set<() => void>()
  let scrolledList: HTMLElement | undefined
  createEffect(
    () => ({
      list: tabsListElement(),
      tab: root.getTabElementBySelectedValue(root.value()),
      dir: direction(),
      axis: root.orientation(),
    }),
    ({ list, tab, dir, axis }) => {
      if (!list || !tab || scrolledList === list || !list.contains(tab)) {
        return
      }
      scrolledList = list
      scrollIntoViewIfNeeded(list, tab, dir, axis)
    },
  )
  const tabResizeObserverElements = new Set<HTMLElement>()
  let resizeObserverRef: ResizeObserver | null = null

  createEffect(
    () => tabsListElement(),
    (listEl) => {
      if (typeof ResizeObserver === 'undefined') {
        return
      }

      const resizeObserver = new ResizeObserver(() => {
        indicatorUpdateListeners.forEach((listener) => {
          listener()
        })
      })

      resizeObserverRef = resizeObserver

      if (listEl) {
        resizeObserver.observe(listEl)
      }

      tabResizeObserverElements.forEach((element) => {
        resizeObserver.observe(element)
      })

      return () => {
        resizeObserver.disconnect()
        if (resizeObserverRef === resizeObserver) {
          resizeObserverRef = null
        }
      }
    },
  )

  const registerIndicatorUpdateListener = (listener: () => void): (() => void) => {
    indicatorUpdateListeners.add(listener)
    return () => {
      indicatorUpdateListeners.delete(listener)
    }
  }

  const registerTabResizeObserverElement = (element: HTMLElement): (() => void) => {
    tabResizeObserverElements.add(element)
    resizeObserverRef?.observe(element)
    return () => {
      tabResizeObserverElements.delete(element)
      resizeObserverRef?.unobserve(element)
    }
  }

  const composite = createCompositeNavigation<TabsTabRegistration>({
    collection: root.tabsCollection,
    orientation: root.orientation,
    direction,
    loop: loopFocus,
    manageFocus: () => true,
    skipDisabled,
    defaultActiveIndex: (items) => {
      const activeValue = root.value()
      return items.findIndex((item) => Object.is(item.value(), activeValue) && !item.disabled?.())
    },
  })

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) {
      return
    }
    composite.handleKeyDown(event)
  }

  const contextValue: TabsListContextValue = {
    activateOnFocus,
    registerIndicatorUpdateListener,
    registerTabResizeObserverElement,
    tabsListElement,
    registerCompositeItem: composite.registerItem,
    getItemTabIndex: composite.getItemTabIndex,
    activeIndex: composite.activeIndex,
    setActiveIndex: composite.setActiveIndex,
    compositeItems: composite.items,
  }

  const state: TabsListState = {
    get orientation() {
      return root.orientation()
    },
    get tabActivationDirection() {
      return root.tabActivationDirection()
    },
  }

  const rest = omit(props, 'activateOnFocus', 'loopFocus', 'skipDisabled', 'ref', 'onKeyDown')

  return (
    <TabsListContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        role="tablist"
        data-base-ui-composite-root
        aria-orientation={root.orientation() === 'vertical' ? 'vertical' : undefined}
        data-orientation={root.orientation()}
        data-activation-direction={root.tabActivationDirection()}
        {...rest}
        ref={[props.ref, (el) => setTabsListElement(el)]}
        onKeyDown={
          composeHandlers(props.onKeyDown, handleKeyDown) as ElementPropsOf<'div'>['onKeyDown']
        }
      />
    </TabsListContextProvider>
  )
}

export namespace TabsList {
  export type State = TabsListState
  export type Props = TabsListProps
}
