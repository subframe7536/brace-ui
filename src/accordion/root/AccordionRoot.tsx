import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, DEV, omit, untrack } from 'solid-js'

import { createCompositeNavigation, createDomCollection } from '../../internals/composite'
import type { CompositeItem } from '../../internals/composite'
import { createControllableValue } from '../../internals/controllable-value'
import { useDirection } from '../../internals/direction-context'
import { areArraysEqual } from '../../internals/item-equality'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'

import { AccordionRootProvider } from './AccordionRootContext'
import type {
  AccordionRootChangeEventDetails,
  AccordionRootChangeEventReason,
  AccordionRootContextValue,
  AccordionRootState,
  AccordionValue,
} from './AccordionRootContext'

export type {
  AccordionRootChangeEventDetails,
  AccordionRootChangeEventReason,
  AccordionRootState,
  AccordionValue,
}

const EMPTY_ARRAY: AccordionValue<never> = Object.freeze([]) as unknown as AccordionValue<never>

export interface AccordionRootProps<Value = any> extends BaseUIComponentProps<
  'div',
  AccordionRoot.State<Value>
> {
  /**
   * The controlled value of the item(s) that should be expanded.
   *
   * To render an uncontrolled accordion, use the `defaultValue` prop instead.
   */
  value?: AccordionValue<Value> | undefined
  /**
   * The uncontrolled value of the item(s) that should be initially expanded.
   *
   * To render a controlled accordion, use the `value` prop instead.
   */
  defaultValue?: AccordionValue<Value> | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Allows the browser's built-in page search to find and expand the panel contents.
   *
   * Overrides the `keepMounted` prop and uses `hidden="until-found"`
   * to hide the element without removing it from the DOM.
   * @default false
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Whether to keep the element in the DOM while the panel is closed.
   * This prop is ignored when `hiddenUntilFound` is used.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Event handler called when an accordion item is expanded or collapsed.
   * Provides the new value as an argument.
   */
  onValueChange?:
    | ((value: AccordionValue<Value>, eventDetails: AccordionRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether multiple items can be open at the same time.
   * @default false
   */
  multiple?: boolean | undefined
  /**
   * Whether the last open accordion item can be collapsed so all items are closed.
   * @default true
   */
  collapsible?: boolean | undefined
  /**
   * The visual and keyboard navigation orientation of the accordion.
   * @default 'vertical'
   */
  orientation?: Orientation | undefined
}

/**
 * Groups all parts of the accordion.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionRoot<Value = any>(props: AccordionRootProps<Value>): JSX.Element {
  const direction = useDirection()

  let hasWarnedKeepMounted = false
  createEffect(
    () => Boolean(props.hiddenUntilFound) && props.keepMounted === false,
    (shouldWarn) => {
      if (DEV && shouldWarn && !hasWarnedKeepMounted) {
        hasWarnedKeepMounted = true
        console.warn(
          'Base UI: The `keepMounted={false}` prop on `Accordion.Root` is ignored when `hiddenUntilFound` is enabled, since panels must remain mounted while closed.',
        )
      }
    },
  )

  const disabled = (): boolean => Boolean(props.disabled)
  const hiddenUntilFound = (): boolean => Boolean(props.hiddenUntilFound)
  const keepMounted = (): boolean => Boolean(props.keepMounted)
  const multiple = (): boolean => Boolean(props.multiple)
  const collapsible = (): boolean => props.collapsible ?? true
  const loopFocus = (): boolean => props.loopFocus ?? true
  const orientation = (): Orientation => props.orientation ?? 'vertical'

  const [value, setValue] = createControllableValue<
    AccordionValue<Value>,
    AccordionRootChangeEventDetails
  >({
    value: () => props.value,
    defaultValue: () => props.defaultValue ?? (EMPTY_ARRAY as AccordionValue<Value>),
    onChange: (nextValue, eventDetails) => {
      props.onValueChange?.(nextValue, eventDetails)
    },
    equals: areArraysEqual,
  })

  const itemCollection = createDomCollection<CompositeItem>()
  const triggerComposite = createCompositeNavigation<CompositeItem>({
    orientation,
    direction,
    loop: loopFocus,
  })

  const itemIndexMap = createMemo(() => {
    const map = new Map<CompositeItem, number>()
    const items = itemCollection.items()
    for (let i = 0; i < items.length; i += 1) {
      map.set(items[i]!, i)
    }
    return map
  })

  const getItemIndex = (item: CompositeItem): number => itemIndexMap().get(item) ?? -1

  const focusTriggerItem = (item: CompositeItem): void => {
    const index = untrack(triggerComposite.items).indexOf(item)
    if (index !== -1) {
      triggerComposite.setActiveIndex(index)
    }
  }

  const handleTriggerKeyDown = (event: KeyboardEvent): boolean => {
    if (untrack(disabled)) {
      return false
    }
    return triggerComposite.handleKeyDown(event)
  }

  const handleValueChange = (
    newValue: Value,
    nextOpen: boolean,
    details: AccordionRootChangeEventDetails,
  ): void => {
    const currentValue = untrack(value)
    let nextValue: AccordionValue<Value>

    if (!untrack(multiple)) {
      nextValue = nextOpen ? [newValue] : []
    } else if (nextOpen) {
      nextValue = currentValue.includes(newValue) ? currentValue : [...currentValue, newValue]
    } else {
      nextValue = currentValue.filter((v) => v !== newValue)
    }

    if (
      !nextOpen &&
      !untrack(collapsible) &&
      nextValue.length === 0 &&
      currentValue.includes(newValue)
    ) {
      return
    }

    setValue(nextValue, details)
  }

  const state: AccordionRootState<Value> = {
    get value() {
      return value()
    },
    get disabled() {
      return disabled()
    },
    get orientation() {
      return orientation()
    },
  }

  const contextValue: AccordionRootContextValue<Value> = {
    disabled,
    handleValueChange,
    hiddenUntilFound,
    keepMounted,
    orientation,
    state,
    value,
    registerItem: itemCollection.registerItem,
    getItemIndex,
    registerTrigger: triggerComposite.registerItem,
    focusTriggerItem,
    handleTriggerKeyDown,
  }

  const rest = omit(
    props,
    'value',
    'defaultValue',
    'disabled',
    'hiddenUntilFound',
    'keepMounted',
    'loopFocus',
    'onValueChange',
    'multiple',
    'collapsible',
    'orientation',
  )

  return (
    <AccordionRootProvider value={contextValue}>
      <Render
        defaultTag="div"
        state={state}
        data-disabled={disabled()}
        data-orientation={orientation()}
        {...rest}
      />
    </AccordionRootProvider>
  )
}

export namespace AccordionRoot {
  export type Value<TValue = any> = AccordionValue<TValue>
  export type State<TValue = any> = AccordionRootState<TValue>
  export type Props<TValue = any> = AccordionRootProps<TValue>
  export type ChangeEventReason = AccordionRootChangeEventReason
  export type ChangeEventDetails = AccordionRootChangeEventDetails
}
