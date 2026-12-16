import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import {
  findBoundaryEnabledIndex,
  findNextEnabledIndex,
  resolveCompositeNavigationKey,
} from '../internals/composite'
import type { CompositeItem } from '../internals/composite'
import { createControllableValue } from '../internals/controllable-value'
import { useDirection } from '../internals/direction-context'
import { createChangeEventDetails } from '../internals/event-details'
import type { BaseUIChangeEventDetails } from '../internals/event-details'
import { composeHandlers } from '../internals/events'
import { areArraysEqual } from '../internals/item-equality'
import { REASONS } from '../internals/reasons'
import { Render } from '../internals/render'
import { ToggleGroupContextProvider } from '../internals/toggle-group-context'
import type { ToggleGroupContextValue } from '../internals/toggle-group-context'
import type { BaseUIComponentProps, Orientation } from '../internals/types'
import { useToolbarRootContext } from '../toolbar/root/ToolbarRootContext'

const EMPTY_ARRAY: ReadonlyArray<never> = []
const ITEM_SELECTOR = 'button, [role="button"]'

function isElementDisabled(el: HTMLElement): boolean {
  return (
    (el as HTMLButtonElement).disabled === true ||
    el.getAttribute('aria-disabled') === 'true' ||
    el.hasAttribute('data-disabled')
  )
}

function getGroupItems(root: HTMLElement): Array<HTMLElement> {
  return Array.from(root.querySelectorAll<HTMLElement>(ITEM_SELECTOR))
}

export interface ToggleGroupState extends Record<string, unknown> {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * When `false` only one item in the group can be pressed. If any item in
   * the group becomes pressed, the others will become unpressed.
   * When `true` multiple items can be pressed.
   * @default false
   */
  multiple: boolean
  /**
   * The orientation of the toggle group.
   */
  orientation: Orientation
}

export type ToggleGroupChangeEventReason = typeof REASONS.none

export type ToggleGroupChangeEventDetails = BaseUIChangeEventDetails<ToggleGroupChangeEventReason>

export interface ToggleGroupProps<Value extends string = string> extends BaseUIComponentProps<
  'div',
  ToggleGroupState
> {
  /**
   * The pressed state of the toggle group represented by an array of
   * the values of all pressed toggle buttons.
   * This is the controlled counterpart of `defaultValue`.
   */
  value?: ReadonlyArray<Value> | undefined
  /**
   * The pressed state of the toggle group represented by an array of
   * the values of all pressed toggle buttons.
   * This is the uncontrolled counterpart of `value`.
   */
  defaultValue?: ReadonlyArray<Value> | undefined
  /**
   * Callback fired when the pressed states of the toggle group changes.
   */
  onValueChange?:
    | ((groupValue: Array<Value>, eventDetails: ToggleGroupChangeEventDetails) => void)
    | undefined
  /**
   * Whether the toggle group should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * When `false` only one item in the group can be pressed. If any item in
   * the group becomes pressed, the others will become unpressed.
   * When `true` multiple items can be pressed.
   * @default false
   */
  multiple?: boolean | undefined
}

/**
 * Provides a shared state to a series of toggle buttons.
 *
 * Documentation: [Base UI Toggle Group](https://base-ui.com/react/components/toggle-group)
 */
export function ToggleGroup<Value extends string = string>(
  props: ToggleGroupProps<Value>,
): JSX.Element {
  const direction = useDirection()
  const toolbarRoot = useToolbarRootContext(true)
  const isInToolbar = Boolean(toolbarRoot)

  const disabled = (): boolean => Boolean(props.disabled || toolbarRoot?.disabled())
  const multiple = (): boolean => Boolean(props.multiple)
  const loopFocus = (): boolean => props.loopFocus ?? true
  const orientation = (): Orientation => props.orientation ?? 'horizontal'

  const [groupElement, setGroupElement] = createSignal<HTMLDivElement | null>(null)
  let activeElement: HTMLElement | null = null

  const [groupValue, setGroupValueState] = createControllableValue<
    ReadonlyArray<Value>,
    ToggleGroupChangeEventDetails
  >({
    value: () => props.value,
    defaultValue: () => props.defaultValue ?? (EMPTY_ARRAY as ReadonlyArray<Value>),
    onChange: (nextValue, eventDetails) => {
      props.onValueChange?.(nextValue as Array<Value>, eventDetails)
    },
    equals: areArraysEqual,
  })

  const setGroupValue = (
    newValue: string,
    nextPressed: boolean,
    eventDetails?: ToggleGroupChangeEventDetails,
  ): void => {
    const currentValue = untrack(groupValue)
    let newGroupValue: Array<Value>
    if (untrack(multiple)) {
      newGroupValue = currentValue.slice() as Array<Value>
      if (nextPressed) {
        if (!newGroupValue.includes(newValue as Value)) {
          newGroupValue.push(newValue as Value)
        }
      } else {
        const index = newGroupValue.indexOf(newValue as Value)
        if (index !== -1) {
          newGroupValue.splice(index, 1)
        }
      }
    } else {
      newGroupValue = nextPressed ? [newValue as Value] : []
    }

    const details = (eventDetails ??
      createChangeEventDetails(REASONS.none)) as ToggleGroupChangeEventDetails
    setGroupValueState(newGroupValue, details)
  }

  const syncRovingTabIndex = (root: HTMLElement, preferred?: HTMLElement | null): void => {
    const items = getGroupItems(root)
    if (items.length === 0) {
      return
    }

    if (untrack(disabled)) {
      for (const item of items) {
        if (!(item instanceof HTMLButtonElement) || !item.disabled) {
          item.setAttribute('tabindex', '-1')
        }
      }
      return
    }

    let target: HTMLElement | undefined
    const prevActive = activeElement
    if (preferred && items.includes(preferred) && !isElementDisabled(preferred)) {
      target = preferred
    } else if (prevActive && items.includes(prevActive) && !isElementDisabled(prevActive)) {
      target = prevActive
    } else {
      target = items.find((item) => !isElementDisabled(item))
    }

    activeElement = target ?? null
    for (const item of items) {
      if (isElementDisabled(item)) {
        if (!(item instanceof HTMLButtonElement) || !item.disabled) {
          item.setAttribute('tabindex', '-1')
        }
      } else {
        item.setAttribute('tabindex', item === target ? '0' : '-1')
      }
    }
  }

  createEffect(
    () => ({ root: groupElement(), isDisabled: disabled() }),
    ({ root }) => {
      if (!root || isInToolbar) {
        return
      }
      syncRovingTabIndex(root)

      if (typeof MutationObserver === 'undefined') {
        return
      }
      const observer = new MutationObserver(() => {
        syncRovingTabIndex(root)
      })
      observer.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['disabled', 'aria-disabled', 'data-disabled'],
      })

      return () => {
        observer.disconnect()
      }
    },
  )

  const handleFocusIn = (event: FocusEvent): void => {
    if (isInToolbar) {
      return
    }
    if (event.currentTarget && !event.composedPath().includes(event.currentTarget)) {
      return
    }
    const root = untrack(groupElement)
    if (!root || untrack(disabled)) {
      return
    }
    const target = event.target
    if (!(target instanceof Node)) {
      return
    }
    const items = getGroupItems(root)
    const focusedItem = items.find((item) => item === target || item.contains(target))
    if (focusedItem && !isElementDisabled(focusedItem)) {
      syncRovingTabIndex(root, focusedItem)
    }
  }

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (isInToolbar) {
      return
    }
    if (event.currentTarget && !event.composedPath().includes(event.currentTarget)) {
      return
    }
    if (event.altKey || event.ctrlKey || event.metaKey || untrack(disabled)) {
      return
    }

    const action = resolveCompositeNavigationKey(event.key, {
      orientation: untrack(orientation),
      direction: untrack(direction),
    })
    if (!action) {
      return
    }

    const root = untrack(groupElement)
    if (!root) {
      return
    }

    const items = getGroupItems(root)
    if (items.length === 0) {
      return
    }

    const compositeItems: Array<CompositeItem> = items.map((item) => ({
      element: () => item,
      disabled: () => isElementDisabled(item),
    }))

    const target = event.target instanceof Node ? event.target : document.activeElement
    const currentIndex = target
      ? items.findIndex((item) => item === target || item.contains(target))
      : -1

    let nextIndex: number
    if (action.type === 'first') {
      nextIndex = findBoundaryEnabledIndex(compositeItems, false)
    } else if (action.type === 'last') {
      nextIndex = findBoundaryEnabledIndex(compositeItems, true)
    } else {
      nextIndex = findNextEnabledIndex(
        compositeItems,
        currentIndex,
        action.delta,
        untrack(loopFocus),
      )
    }

    if (nextIndex === -1 || nextIndex === currentIndex) {
      return
    }

    const nextItem = items[nextIndex]
    if (!nextItem) {
      return
    }

    event.preventDefault()
    syncRovingTabIndex(root, nextItem)
    nextItem.focus()
  }

  const state: ToggleGroupState = {
    get disabled() {
      return disabled()
    },
    get multiple() {
      return multiple()
    },
    get orientation() {
      return orientation()
    },
  }

  const contextValue: ToggleGroupContextValue = {
    value: groupValue,
    setGroupValue,
    disabled,
    activeElement: () => activeElement,
  }

  const rest = omit(
    props,
    'value',
    'defaultValue',
    'onValueChange',
    'disabled',
    'loopFocus',
    'orientation',
    'multiple',
    'ref',
    'onKeyDown',
    'onFocusIn',
  )

  return (
    <ToggleGroupContextProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        role="group"
        data-base-ui-composite-root=""
        data-disabled={disabled()}
        data-multiple={multiple()}
        data-orientation={orientation()}
        {...rest}
        ref={[props.ref, (el) => setGroupElement(el as HTMLDivElement)]}
        onKeyDown={composeHandlers(props.onKeyDown, handleKeyDown)}
        onFocusIn={composeHandlers(props.onFocusIn, handleFocusIn)}
      />
    </ToggleGroupContextProvider>
  )
}

export namespace ToggleGroup {
  export type State = ToggleGroupState
  export type Props<Value extends string = string> = ToggleGroupProps<Value>
  export type ChangeEventReason = ToggleGroupChangeEventReason
  export type ChangeEventDetails = ToggleGroupChangeEventDetails
}
