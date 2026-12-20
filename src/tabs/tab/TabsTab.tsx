import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { isElement, isNode } from '../../internals/overlay/dom'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import { createRenderedId } from '../../internals/rendered-id'
import type { BaseUIComponentProps, ElementPropsOf, NativeButtonProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useTabsListContext } from '../list/TabsListContext'
import type { TabsRootOrientation } from '../root/TabsRoot'
import { useTabsRootContext } from '../root/TabsRootContext'
import type { TabsTabRegistration } from '../root/TabsRootContext'

export type TabsTabValue = any | null

export type TabsTabActivationDirection = 'left' | 'right' | 'up' | 'down' | 'none'

export interface TabsTabPosition {
  left: number
  right: number
  top: number
  bottom: number
}

export interface TabsTabSize {
  width: number
  height: number
}

export interface TabsTabMetadata {
  disabled: boolean
  id: string | undefined
  value: TabsTabValue | undefined
}

export interface TabsTabState extends Record<string, unknown> {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the component is active.
   */
  active: boolean
  /**
   * The component orientation.
   */
  orientation: TabsRootOrientation
  /**
   * The direction used for tab activation.
   */
  tabActivationDirection: TabsTabActivationDirection
}

export interface TabsTabProps
  extends NativeButtonProps, Omit<BaseUIComponentProps<'button', TabsTabState>, 'value'> {
  /**
   * The value of the Tab.
   */
  value: TabsTabValue
  /**
   * Whether the Tab is disabled.
   *
   * If a first Tab on a `<Tabs.List>` is disabled, it won't initially be selected.
   * Instead, the next enabled Tab will be selected.
   * However, it does not work like this during server-side rendering, as it is not known
   * during pre-rendering which Tabs are disabled.
   * To work around it, ensure that `defaultValue` or `value` on `<Tabs.Root>` is set to an enabled Tab's value.
   */
  disabled?: boolean | undefined
}

/**
 * An individual interactive tab button that toggles the corresponding panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsTab(props: TabsTabProps): JSX.Element {
  const root = useTabsRootContext()
  const list = useTabsListContext()

  const disabled = (): boolean => Boolean(props.disabled)
  const active = (): boolean => props.value === root.value()
  const nativeButton = (): boolean => props.nativeButton ?? true

  const id = createId(() => props.id, 'tab')
  const [tabElement, setTabElement] = createSignal<HTMLElement | null>(null)
  const renderedId = createRenderedId({
    element: tabElement,
    fallbackId: id,
    render: () => props.render,
  })

  const tabItem: TabsTabRegistration = {
    element: () => tabElement() ?? undefined,
    disabled,
    id: () => renderedId() ?? '',
    value: () => props.value,
  }

  createEffect(
    () => tabElement(),
    (el) => {
      if (!el) {
        return
      }
      const unregisterItem = list.registerCompositeItem(tabItem)
      const unregisterResize = list.registerTabResizeObserverElement(el)
      return () => {
        unregisterResize()
        unregisterItem()
      }
    },
  )

  let isPressing = false
  let isMainButton = false
  let cleanupPointerListeners: (() => void) | undefined

  onCleanup(() => {
    cleanupPointerListeners?.()
    cleanupPointerListeners = undefined
  })

  const button = createButtonBehavior({
    disabled,
    composite: () => true,
    nativeButton,
    focusableWhenDisabled: () => true,
    tabIndex: () =>
      (props.tabindex === false ? undefined : props.tabindex) ?? list.getItemTabIndex(tabItem),
    type: () => props.type,
  })

  const activate = (event: Event): void => {
    const trigger = isElement(event.currentTarget) ? event.currentTarget : undefined
    root.onValueChange(
      untrack(() => props.value),
      createChangeEventDetails(REASONS.none, event, trigger, {
        activationDirection: 'none' as TabsTabActivationDirection,
      }),
    )
  }

  const handleClick = (event: MouseEvent): void => {
    button.handleClick(event, (ev) => {
      if (untrack(active)) {
        return
      }
      activate(ev)
    })
  }

  const handleFocus = (event: FocusEvent): void => {
    if (!untrack(disabled)) {
      const idx = untrack(list.compositeItems).indexOf(tabItem)
      if (idx > -1) {
        list.setActiveIndex(idx)
      }
    }

    if (untrack(active) || untrack(disabled)) {
      return
    }

    if (untrack(list.activateOnFocus) && (!isPressing || isMainButton)) {
      activate(event)
    }
  }

  const handlePointerDown = (event: PointerEvent): void => {
    if (untrack(active) || untrack(disabled)) {
      return
    }

    isPressing = true
    isMainButton = event.button === 0

    const doc = isNode(event.currentTarget)
      ? (event.currentTarget.ownerDocument ?? document)
      : document

    cleanupPointerListeners?.()

    const handlePointerEnd = (): void => {
      isPressing = false
      isMainButton = false
      doc.removeEventListener('pointerup', handlePointerEnd)
      doc.removeEventListener('pointercancel', handlePointerEnd)
      cleanupPointerListeners = undefined
    }

    doc.addEventListener('pointerup', handlePointerEnd)
    doc.addEventListener('pointercancel', handlePointerEnd)
    cleanupPointerListeners = handlePointerEnd
  }

  const state: TabsTabState = {
    get disabled() {
      return disabled()
    },
    get active() {
      return active()
    },
    get orientation() {
      return root.orientation()
    },
    get tabActivationDirection() {
      return root.tabActivationDirection()
    },
  }

  const rest = omit(
    props,
    'value',
    'disabled',
    'nativeButton',
    'id',
    'type',
    'tabindex',
    'ref',
    'onClick',
    'onFocus',
    'onPointerDown',
    'onKeyDown',
    'onKeyUp',
  )

  return (
    <Render
      defaultTag="button"
      state={state}
      role="tab"
      id={id()}
      type={button.type()}
      disabled={button.disabled()}
      aria-controls={root.getTabPanelIdByValue(props.value)}
      aria-selected={active() ? 'true' : 'false'}
      aria-disabled={button.ariaDisabled()}
      tabindex={button.tabIndex()}
      data-active={active()}
      data-disabled={button.dataDisabled()}
      data-orientation={root.orientation()}
      data-activation-direction={root.tabActivationDirection()}
      {...rest}
      ref={[props.ref, (el) => setTabElement(el as HTMLElement)]}
      onClick={composeHandlers(props.onClick, handleClick) as ElementPropsOf<'button'>['onClick']}
      onFocus={composeHandlers(props.onFocus, handleFocus) as ElementPropsOf<'button'>['onFocus']}
      onPointerDown={
        composeHandlers(
          props.onPointerDown,
          handlePointerDown,
        ) as ElementPropsOf<'button'>['onPointerDown']
      }
      onKeyDown={
        composeHandlers(
          props.onKeyDown,
          button.handleKeyDown,
        ) as ElementPropsOf<'button'>['onKeyDown']
      }
      onKeyUp={
        composeHandlers(props.onKeyUp, button.handleKeyUp) as ElementPropsOf<'button'>['onKeyUp']
      }
    />
  )
}

export namespace TabsTab {
  export type Value = TabsTabValue
  export type ActivationDirection = TabsTabActivationDirection
  export type Position = TabsTabPosition
  export type Size = TabsTabSize
  export type Metadata = TabsTabMetadata
  export type State = TabsTabState
  export type Props = TabsTabProps
}
