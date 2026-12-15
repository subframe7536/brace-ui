import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { ensureBaseUIEvent, invokeHandlers } from '../../internals/events'
import { useSetFieldFocused } from '../../internals/field-root-context'
import { HiddenInput } from '../../internals/hidden-input'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, ElementPropsOf, NativeButtonProps } from '../../internals/types'
import { callHandler } from '../../internals/utils'
import { useToolbarRootContext } from '../../toolbar/root/ToolbarRootContext'
import type { ToolbarCompositeItem } from '../../toolbar/root/ToolbarRootContext'
import type { SegmentedControlOrientation } from '../root/SegmentedControlRoot'
import { useSegmentedControlRootContext } from '../root/SegmentedControlRootContext'
import type { SegmentedControlCompositeItem } from '../root/SegmentedControlRootContext'

export interface SegmentedControlItemState extends Record<string, unknown> {
  /**
   * Whether this item is the control's checked value.
   */
  checked: boolean
  /**
   * Whether this item is disabled, by itself, the segmented control, a fieldset, or a toolbar.
   */
  disabled: boolean
  /**
   * Whether the segmented control is read-only.
   */
  readOnly: boolean
  /**
   * Whether a selection is required before submitting a form.
   */
  required: boolean
  /**
   * Which way the items run.
   */
  orientation: SegmentedControlOrientation
}

export interface SegmentedControlItemProps
  extends
    NativeButtonProps,
    Omit<BaseUIComponentProps<'button', SegmentedControlItemState>, 'value'> {
  /**
   * What the value becomes when this item is checked.
   */
  value: string
  /**
   * Skips the item: arrow keys pass it and it can't be focused or checked.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A ref to access the hidden native radio `<input>` element.
   */
  inputRef?: JSX.Ref<HTMLInputElement> | undefined
}

const onHiddenInvalid = (event: Event): void => {
  event.preventDefault()
}

/**
 * One selectable option in a segmented control, along with a hidden native radio
 * input for form submission, reset, and validation.
 * Renders a `<button>` element and a hidden `<input type="radio">`.
 */
export function SegmentedControlItem(props: SegmentedControlItemProps): JSX.Element {
  const root = useSegmentedControlRootContext()
  const toolbar = useToolbarRootContext(true)

  const itemDisabled = (): boolean => Boolean(props.disabled)
  const disabled = (): boolean => Boolean(itemDisabled() || root.disabled())
  const readOnly = (): boolean => root.readOnly()
  const required = (): boolean => root.required()
  const orientation = (): SegmentedControlOrientation => root.orientation()
  const isNativeButton = (): boolean => props.nativeButton ?? true
  const checked = (): boolean => root.isChecked(props.value)

  const [itemElement, setItemElement] = createSignal<HTMLElement | null>(null)
  const [inputElement, setInputElement] = createSignal<HTMLInputElement | null>(null)

  const setFieldFocused = useSetFieldFocused(disabled, itemElement)

  const compositeItem: SegmentedControlCompositeItem = {
    element: () => itemElement() ?? undefined,
    disabled: () => itemDisabled() || root.rootDisabled(),
    value: () => props.value,
    itemDisabled,
  }

  createEffect(itemElement, (el) => {
    if (!el) {
      return
    }
    return root.registerItem(compositeItem)
  })

  const toolbarCompositeItem: ToolbarCompositeItem = {
    element: () => itemElement() ?? undefined,
    disabled: () => itemDisabled() || root.rootDisabled(),
  }

  createEffect(itemElement, (el) => {
    if (!el || !toolbar) {
      return
    }
    return toolbar.registerItem(toolbarCompositeItem)
  })

  createEffect(inputElement, (el) => {
    if (!el) {
      return
    }
    const unregister = root.validation.registerInput(el, {
      getControlElement: () => itemElement(),
      value: undefined,
    })
    return () => {
      unregister?.()
    }
  })

  createEffect(
    () => [inputElement(), checked()] as const,
    ([el, isChecked]) => {
      if (!el) {
        return
      }
      if (el.checked !== isChecked) {
        el.checked = isChecked
      }
    },
  )

  const computedTabIndex = createMemo((): number | string | undefined => {
    if (typeof props.tabindex === 'number' || typeof props.tabindex === 'string') {
      return props.tabindex
    }
    if (itemDisabled()) {
      return undefined
    }
    if (root.rootDisabled()) {
      return -1
    }
    if (toolbar) {
      return toolbar.getItemTabIndex(toolbarCompositeItem)
    }
    return root.getItemTabIndex(compositeItem)
  })

  const focusableWhenDisabled = (): boolean =>
    Boolean(toolbar && root.toolbarDisabled() && !itemDisabled() && !root.rootDisabled())

  const behavior = createButtonBehavior({
    disabled,
    focusableWhenDisabled,
    nativeButton: isNativeButton,
    tabIndex: computedTabIndex,
    type: () => 'button',
  })

  const selectThisItem = (event: Event): void => {
    if (untrack(disabled) || untrack(readOnly)) {
      return
    }
    root.selectValue(
      untrack(() => props.value),
      {
        reason: REASONS.itemPress,
        event,
        trigger: untrack(itemElement) ?? undefined,
      },
    )
  }

  const handleClick = (event: MouseEvent): void => {
    if (untrack(disabled)) {
      event.preventDefault()
      return
    }
    selectThisItem(event)
  }

  const handleMouseDown = (event: MouseEvent): void => {
    if (untrack(itemDisabled) || untrack(root.rootDisabled)) {
      event.preventDefault()
    }
  }

  const handleFocus = (): void => {
    root.setActiveItem(compositeItem)
    setFieldFocused(true)
  }

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    if (toolbar && event.key === 'Enter') {
      event.preventDefault()
      if (!untrack(disabled)) {
        selectThisItem(event)
      }
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      if (!event.repeat) {
        const inputEl = untrack(inputElement)
        const formEl = inputEl?.form ?? untrack(itemElement)?.closest('form') ?? null
        formEl?.requestSubmit?.()
      }
      return
    }

    if (event.key === ' ' && !untrack(isNativeButton)) {
      event.preventDefault()
      return
    }

    behavior.handleKeyDown(event)
  }

  const handleKeyUp = (event: KeyboardEvent): void => {
    if (event.key === ' ' && !untrack(isNativeButton)) {
      if (!untrack(disabled)) {
        selectThisItem(event)
      }
      return
    }
    behavior.handleKeyUp(event)
  }

  const state: SegmentedControlItemState = {
    get checked() {
      return checked()
    },
    get disabled() {
      return disabled()
    },
    get readOnly() {
      return readOnly()
    },
    get required() {
      return required()
    },
    get orientation() {
      return orientation()
    },
  }

  const onItemClick: ElementPropsOf<'button'>['onClick'] = (event) => {
    if (untrack(disabled)) {
      event.preventDefault()
      ensureBaseUIEvent(event).preventBaseUIHandler()
      return
    }
    invokeHandlers(event, props.onClick as any, handleClick)
  }

  const onItemMouseDown: ElementPropsOf<'button'>['onMouseDown'] = (event) => {
    if (untrack(itemDisabled) || untrack(root.rootDisabled)) {
      handleMouseDown(event)
      ensureBaseUIEvent(event).preventBaseUIHandler()
      return
    }
    if (props.onMouseDown) {
      callHandler(ensureBaseUIEvent(event), props.onMouseDown as any)
    }
  }

  const onItemFocus: ElementPropsOf<'button'>['onFocus'] = (event) => {
    invokeHandlers(event, props.onFocus as any, handleFocus)
  }

  const onItemKeyDown: ElementPropsOf<'button'>['onKeyDown'] = (event) => {
    invokeHandlers(event, props.onKeyDown as any, handleKeyDown)
  }

  const onItemKeyUp: ElementPropsOf<'button'>['onKeyUp'] = (event) => {
    invokeHandlers(event, props.onKeyUp as any, handleKeyUp)
  }

  const hiddenInputName = (): string | undefined => root.name()

  const rest = omit(
    props,
    'value',
    'disabled',
    'nativeButton',
    'inputRef',
    'tabindex',
    'ref',
    'onClick',
    'onMouseDown',
    'onFocus',
    'onKeyDown',
    'onKeyUp',
  )

  return (
    <>
      <Render
        defaultTag="button"
        state={state}
        type={isNativeButton() ? 'button' : undefined}
        role="radio"
        aria-checked={checked() ? 'true' : 'false'}
        disabled={isNativeButton() && itemDisabled() ? true : undefined}
        aria-disabled={disabled() ? 'true' : undefined}
        tabindex={computedTabIndex()}
        data-checked={checked()}
        data-unchecked={!checked()}
        data-disabled={disabled()}
        data-readonly={readOnly()}
        data-required={required()}
        data-orientation={orientation()}
        {...rest}
        ref={[props.ref, (el) => setItemElement(el as HTMLElement)]}
        onClick={onItemClick}
        onMouseDown={onItemMouseDown}
        onFocus={onItemFocus}
        onKeyDown={onItemKeyDown}
        onKeyUp={onItemKeyUp}
      />
      <HiddenInput
        ref={[props.inputRef, (el) => setInputElement(el)]}
        type="radio"
        name={hiddenInputName()}
        form={root.form()}
        value={props.value}
        checked={checked()}
        disabled={disabled()}
        required={required() && !root.toolbarDisabled() && hiddenInputName() !== undefined}
        tabindex={-1}
        aria-hidden="true"
        onInvalid={onHiddenInvalid}
        onChange={() => {}}
      />
    </>
  )
}

export namespace SegmentedControlItem {
  export type State = SegmentedControlItemState
  export type Props = SegmentedControlItemProps
}
