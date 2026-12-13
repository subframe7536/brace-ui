import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, omit, untrack } from 'solid-js'

import { AriaCombobox } from '../../combobox/root/AriaCombobox'
import type { AriaComboboxState } from '../../combobox/root/AriaCombobox'
import type { Group } from '../../combobox/root/utils/resolveValueLabel'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import { stringifyAsLabel } from '../../internals/item-equality'
import { REASONS } from '../../internals/reasons'

/**
 * Groups all parts of the autocomplete.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
export function AutocompleteRoot<ItemValue = any>(
  props: AutocompleteRoot.Props<ItemValue>,
): JSX.Element {
  const mode = createMemo(() => props.mode ?? 'list')
  const enableInline = createMemo(
    () => (mode() === 'inline' || mode() === 'both') && !props.readOnly,
  )
  const staticItems = createMemo(() => mode() === 'inline' || mode() === 'none')
  const isControlled = () => props.value !== undefined

  const [internalValue, setInternalValue] = createSignal(untrack(() => props.defaultValue ?? ''))
  const [inlineInputValue, setInlineInputValue] = createSignal((prev?: string) => {
    void props.value
    if (isControlled() || !enableInline() || prev === undefined) {
      return ''
    }
    return prev
  })

  const resolvedInputValue = createMemo(() => {
    if (enableInline() && inlineInputValue() !== '') {
      return inlineInputValue()
    }
    if (isControlled()) {
      return props.value ?? ''
    }
    return internalValue()
  })

  const resolvedQuery = createMemo(() =>
    String((isControlled() ? props.value : internalValue()) ?? '').trim(),
  )

  function handleValueChange(nextValue: string, eventDetails: AutocompleteRoot.ChangeEventDetails) {
    props.onValueChange?.(nextValue, eventDetails)
    if (eventDetails.isCanceled) {
      return
    }
    setInlineInputValue('')
    if (!isControlled()) {
      setInternalValue(nextValue)
    }
  }

  function handleItemHighlighted(
    highlightedValue: any,
    eventDetails: AriaCombobox.HighlightEventDetails,
  ) {
    props.onItemHighlighted?.(highlightedValue, eventDetails)

    if (eventDetails.reason === REASONS.pointer) {
      return
    }

    setInlineInputValue(
      untrack(enableInline) && highlightedValue !== undefined && highlightedValue !== null
        ? stringifyAsLabel(highlightedValue, props.itemToStringValue)
        : '',
    )
  }

  const other = omit(
    props,
    'openOnInputClick',
    'fillInputOnItemPress',
    'value',
    'defaultValue',
    'onValueChange',
    'mode',
    'itemToStringValue',
    'onItemHighlighted',
    'filter',
  )

  return (
    <AriaCombobox
      {...(other as any)}
      itemToStringLabel={props.itemToStringValue}
      openOnInputClick={props.openOnInputClick ?? false}
      selectionMode="none"
      fillInputOnItemPress={props.fillInputOnItemPress ?? true}
      filter={staticItems() ? null : props.filter}
      filterQuery={mode() === 'both' ? resolvedQuery() : undefined}
      autoComplete={props.readOnly ? 'none' : mode()}
      inputValue={resolvedInputValue()}
      isInputValueControlled={isControlled()}
      defaultInputValue={props.defaultValue}
      onInputValueChange={handleValueChange}
      onItemHighlighted={handleItemHighlighted}
    />
  )
}

export interface AutocompleteRootState extends AriaComboboxState {}

export interface AutocompleteRootActions {
  unmount: () => void
  close: () => void
}

export type AutocompleteRootChangeEventReason = AriaCombobox.ChangeEventReason
export type AutocompleteRootChangeEventDetails =
  BaseUIChangeEventDetails<AutocompleteRootChangeEventReason>
export type AutocompleteRootOpenChangeEventDetails = AutocompleteRootChangeEventDetails & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
}

export type AutocompleteRootHighlightEventReason = AriaCombobox.HighlightEventReason
export type AutocompleteRootHighlightEventDetails = AriaCombobox.HighlightEventDetails

export interface AutocompleteRootProps<ItemValue = any> extends Omit<
  AriaCombobox.Props<ItemValue, 'none'>,
  | 'selectionMode'
  | 'selectedValue'
  | 'defaultSelectedValue'
  | 'onSelectedValueChange'
  | 'itemToStringValue'
  | 'isItemEqualToValue'
  | 'inputValue'
  | 'defaultInputValue'
  | 'isInputValueControlled'
  | 'resetInputOnBlur'
  | 'onInputValueChange'
  | 'autoComplete'
  | 'formAutoComplete'
  | 'itemToStringLabel'
  | 'inline'
  | 'autoHighlight'
  | 'keepHighlight'
  | 'highlightItemOnHover'
  | 'actionsRef'
  | 'onOpenChange'
  | 'openOnInputClick'
  | 'form'
  | 'items'
  | 'filteredItems'
  | 'filter'
> {
  /**
   * Identifies the form that owns the internal input.
   */
  form?: string | undefined
  /**
   * The items to be displayed in the list.
   * Can be either a flat array of items or an array of groups with items.
   */
  items?: ReadonlyArray<ItemValue> | ReadonlyArray<Group<ItemValue>> | undefined
  /**
   * Filtered items to display in the list.
   */
  filteredItems?: ReadonlyArray<ItemValue> | ReadonlyArray<Group<ItemValue>> | undefined
  /**
   * Filter function used to match items against the input query.
   */
  filter?: AriaCombobox.Props<ItemValue, 'none'>['filter'] | undefined
  /**
   * Controls how the autocomplete behaves with respect to list filtering and inline autocompletion.
   * @default 'list'
   */
  mode?: 'list' | 'both' | 'inline' | 'none' | undefined
  /**
   * Whether the list is rendered inline without using the component's own popup.
   * @default false
   */
  inline?: boolean | undefined
  /**
   * Whether the first matching item is highlighted automatically.
   * @default false
   */
  autoHighlight?: boolean | 'always' | undefined
  /**
   * Whether the highlighted item should be preserved when the pointer leaves the list.
   * @default false
   */
  keepHighlight?: boolean | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined
  /**
   * The uncontrolled input value of the autocomplete when it's initially rendered.
   */
  defaultValue?: string | undefined
  /**
   * The input value of the autocomplete. Use when controlled.
   */
  value?: string | undefined
  /**
   * Event handler called when the input value of the autocomplete changes.
   */
  onValueChange?:
    | ((value: string, eventDetails: AutocompleteRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether clicking an item should submit the autocomplete's owning form.
   * @default false
   */
  submitOnItemClick?: boolean | undefined
  /**
   * Converts an object item value to a string representation for display and form submission.
   */
  itemToStringValue?: ((itemValue: ItemValue) => string) | undefined
  /**
   * A ref to imperative actions (`unmount`, `close`).
   */
  actionsRef?: ((actions: AutocompleteRootActions) => void) | undefined
  /**
   * Event handler called when the popup is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: AutocompleteRootOpenChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   */
  onItemHighlighted?:
    | ((
        highlightedValue: ItemValue | undefined,
        eventDetails: AutocompleteRootHighlightEventDetails,
      ) => void)
    | undefined
  /**
   * Whether the popup opens when clicking the input.
   * @default false
   */
  openOnInputClick?: boolean | undefined
}

export namespace AutocompleteRoot {
  export type Props<ItemValue = any> = AutocompleteRootProps<ItemValue>
  export type State = AutocompleteRootState
  export type Actions = AutocompleteRootActions
  export type ChangeEventReason = AutocompleteRootChangeEventReason
  export type ChangeEventDetails = AutocompleteRootChangeEventDetails
  export type OpenChangeEventDetails = AutocompleteRootOpenChangeEventDetails
  export type HighlightEventReason = AutocompleteRootHighlightEventReason
  export type HighlightEventDetails = AutocompleteRootHighlightEventDetails
}
