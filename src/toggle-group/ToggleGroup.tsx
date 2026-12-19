import type { JSX } from '@solidjs/web'
import { omit, untrack } from 'solid-js'

import { createCompositeNavigation } from '../internals/composite'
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

  const composite = createCompositeNavigation<CompositeItem>({
    orientation,
    direction,
    loop: loopFocus,
  })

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

  const setActiveItem = (item: CompositeItem): void => {
    const idx = untrack(composite.items).indexOf(item)
    if (idx !== -1 && idx !== untrack(composite.activeIndex)) {
      composite.setActiveIndex(idx)
    }
  }

  const handleFocusIn = (event: FocusEvent): void => {
    if (isInToolbar || untrack(disabled)) {
      return
    }
    if (event.currentTarget && !event.composedPath().includes(event.currentTarget)) {
      return
    }
    const target = event.target
    if (!(target instanceof Node)) {
      return
    }
    composite.sortItems()
    const items = untrack(composite.items)
    const focusedIndex = items.findIndex((item) => {
      const node = untrack(item.element)
      return node !== undefined && (node === target || node.contains(target))
    })
    const focusedDisabled = items[focusedIndex]?.disabled
    if (focusedIndex !== -1 && !(focusedDisabled ? untrack(focusedDisabled) : false)) {
      composite.setActiveIndex(focusedIndex)
    }
  }

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (isInToolbar || untrack(disabled)) {
      return
    }
    if (event.currentTarget && !event.composedPath().includes(event.currentTarget)) {
      return
    }
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return
    }
    const target = event.target instanceof Node ? event.target : null
    if (!target) {
      return
    }
    composite.sortItems()
    const items = untrack(composite.items)
    const targetIndex = items.findIndex((item) => {
      const node = untrack(item.element)
      return node !== undefined && (node === target || node.contains(target))
    })
    if (targetIndex === -1) {
      return
    }
    if (targetIndex !== untrack(composite.activeIndex)) {
      composite.setActiveIndex(targetIndex)
    }
    composite.handleKeyDown(event)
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
    activeElement: () => {
      const idx = composite.activeIndex()
      const items = composite.items()
      return items[idx]?.element() ?? null
    },
    registerItem: isInToolbar ? undefined : composite.registerItem,
    getItemTabIndex: isInToolbar ? undefined : composite.getItemTabIndex,
    setActiveItem: isInToolbar ? undefined : setActiveItem,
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
        ref={props.ref}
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
