import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

import { AriaCombobox } from './AriaCombobox'
import type { AriaComboboxState } from './AriaCombobox'

/**
 * Groups all parts of the combobox.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxRoot<
  Value = any,
  Multiple extends boolean | undefined = false,
  Item = Value,
>(props: ComboboxRoot.Props<Value, Multiple, Item>): JSX.Element {
  const other = omit(props, 'multiple', 'defaultValue', 'value', 'onValueChange', 'autoComplete')

  return (
    <AriaCombobox
      {...(other as any)}
      selectionMode={props.multiple ? 'multiple' : 'single'}
      selectedValue={props.value}
      defaultSelectedValue={props.defaultValue}
      onSelectedValueChange={props.onValueChange}
      formAutoComplete={props.autoComplete}
    />
  )
}

type ModeFromMultiple<Multiple extends boolean | undefined> = Multiple extends true
  ? 'multiple'
  : 'single'

type ComboboxInputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? ReadonlyArray<Value>
  : Value

type ComboboxOutputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? Array<Value>
  : Value

export type ComboboxRootProps<
  Value = any,
  Multiple extends boolean | undefined = false,
  Item = Value,
> = Omit<
  AriaCombobox.Props<Value, ModeFromMultiple<Multiple>, Item>,
  | 'fillInputOnItemPress'
  | 'autoComplete'
  | 'formAutoComplete'
  | 'submitOnItemClick'
  | 'autoHighlight'
  | 'keepHighlight'
  | 'highlightItemOnHover'
  | 'itemToStringLabel'
  | 'itemToStringValue'
  | 'isItemEqualToValue'
  | 'selectionMode'
  | 'defaultSelectedValue'
  | 'selectedValue'
  | 'onSelectedValueChange'
  | 'actionsRef'
  | 'onOpenChange'
  | 'onInputValueChange'
  | 'isInputValueControlled'
  | 'onItemHighlighted'
  | 'onInlineHighlight'
  | 'onItemSelect'
> & {
  /**
   * Whether multiple items can be selected.
   * @default false
   */
  multiple?: Multiple | undefined
  /**
   * Provides a hint to the browser for autofill.
   */
  autoComplete?: string | undefined
  /**
   * Whether the first matching item is highlighted automatically while filtering.
   * @default false
   */
  autoHighlight?: boolean | 'input-change' | 'always' | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * Disabling this prop allows CSS `:hover` to be differentiated from the `:focus` (`data-highlighted`) state.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined
  /**
   * When the item values are objects (`<Combobox.Item value={object}>`), this function converts the object value to a string representation for display in the input.
   */
  itemToStringLabel?: ((itemValue: Value) => string) | undefined
  /**
   * When the item values are objects (`<Combobox.Item value={object}>`), this function converts the object value to a string representation for form submission.
   */
  itemToStringValue?: ((itemValue: Value) => string) | undefined
  /**
   * Custom comparison logic used to determine if a combobox item value matches the current selected value.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * The uncontrolled selected value of the combobox when it's initially rendered.
   * To render a controlled combobox, use the `value` prop instead.
   */
  defaultValue?: ComboboxInputValue<Value, Multiple> | null | undefined
  /**
   * A ref to imperative actions (`unmount`, `close`).
   */
  actionsRef?: ((actions: ComboboxRoot.Actions) => void) | undefined
  /**
   * Event handler called when the popup is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: ComboboxRoot.OpenChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when the input value changes.
   */
  onInputValueChange?:
    | ((inputValue: string, eventDetails: ComboboxRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   */
  onItemHighlighted?:
    | ((
        highlightedValue: Value | undefined,
        eventDetails: ComboboxRoot.HighlightEventDetails,
      ) => void)
    | undefined
  /**
   * The selected value of the combobox. Use when controlled.
   */
  value?: ComboboxInputValue<Value, Multiple> | null | undefined
  /**
   * Event handler called when the selected value of the combobox changes.
   */
  onValueChange?:
    | ((
        value: ComboboxOutputValue<Value, Multiple> | (Multiple extends true ? never : null),
        eventDetails: ComboboxRoot.ChangeEventDetails,
      ) => void)
    | undefined
}

export interface ComboboxRootState extends AriaComboboxState {}

export type ComboboxRootActions = AriaCombobox.Actions

export type ComboboxRootOpenChangeEventDetails = AriaCombobox.OpenChangeEventDetails

export type ComboboxRootChangeEventReason = AriaCombobox.ChangeEventReason
export type ComboboxRootChangeEventDetails = AriaCombobox.ChangeEventDetails

export type ComboboxRootHighlightEventReason = AriaCombobox.HighlightEventReason
export type ComboboxRootHighlightEventDetails = AriaCombobox.HighlightEventDetails

export namespace ComboboxRoot {
  export type Props<
    Value = any,
    Multiple extends boolean | undefined = false,
    Item = Value,
  > = ComboboxRootProps<Value, Multiple, Item>
  export type State = ComboboxRootState
  export type Actions = ComboboxRootActions
  export type ChangeEventReason = ComboboxRootChangeEventReason
  export type ChangeEventDetails = ComboboxRootChangeEventDetails
  export type OpenChangeEventDetails = ComboboxRootOpenChangeEventDetails
  export type HighlightEventReason = ComboboxRootHighlightEventReason
  export type HighlightEventDetails = ComboboxRootHighlightEventDetails
}
