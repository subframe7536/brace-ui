import type { JSX } from '@solidjs/web'
import { createMemo, createSignal, omit, untrack } from 'solid-js'

import { createElementRegistrationRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useMenuFilterPart } from '../filter-root/MenuFilterContext'
import { useMenuRootContext } from '../root/MenuRootContext'

const NO_FORM_ID = 'base-ui-filter-input-no-form'

export interface MenuInputState extends Record<string, unknown> {
  /**
   * Whether the input shows its focus ring.
   * Cleared when keyboard navigation highlights an item.
   */
  highlighted: boolean
}

export interface MenuInputProps extends Omit<
  BaseUIComponentProps<'input', MenuInputState>,
  'name' | 'form'
> {}

/**
 * A search field that filters the menu items.
 * Requires the menu to be wrapped in `Menu.FilterProvider`.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuInput(props: MenuInputProps): JSX.Element {
  const filterCtx = useMenuFilterPart('Input')
  const ctx = useMenuRootContext()
  const id = createId(() => props.id, 'menu-input')
  const [composingValue, setComposingValue] = createSignal<string | null>(null)
  let isComposing = false

  const [inputRef] = createElementRegistrationRef<HTMLInputElement>((node) => {
    filterCtx.setFocusOwnerElement(node)
    if (untrack(ctx.open) && document.contains(node)) {
      node.focus({ preventScroll: true })
    }
    filterCtx.setInputFocusVisible(document.activeElement === node)
    return () => {
      if (untrack(filterCtx.focusOwnerElement) === node) {
        filterCtx.setFocusOwnerElement(undefined)
      }
      filterCtx.setInputFocusVisible(false)
    }
  })

  const disabled = createMemo(() => ctx.disabled() || Boolean(props.disabled))
  const highlighted = createMemo(
    () =>
      filterCtx.inputFocusVisible() &&
      (!filterCtx.keyboardModality() || ctx.highlightedItemId() === undefined),
  )

  function commitValue(nextValue: string, nativeEvent: Event) {
    if (!untrack(ctx.open)) {
      return
    }
    const reason = nextValue === '' ? REASONS.inputClear : REASONS.inputChange
    filterCtx.setQuery(nextValue, createChangeEventDetails(reason, nativeEvent))
  }

  function handleInput(event: InputEvent & { currentTarget: HTMLInputElement }) {
    if (isComposing) {
      setComposingValue(event.currentTarget.value)
      return
    }
    commitValue(event.currentTarget.value, event)
  }

  function handleCompositionStart(event: CompositionEvent & { currentTarget: HTMLInputElement }) {
    isComposing = true
    setComposingValue(event.currentTarget.value)
  }

  function handleCompositionEnd(event: CompositionEvent & { currentTarget: HTMLInputElement }) {
    if (!isComposing) {
      return
    }
    isComposing = false
    setComposingValue(null)
    commitValue(event.currentTarget.value, event)
  }

  function handleKeyDown(event: KeyboardEvent) {
    filterCtx.setKeyboardModality(true)

    if (event.key === 'Enter') {
      const idx = untrack(ctx.highlightedIndex)
      if (idx !== null) {
        const entry = untrack(ctx.items)[idx]
        const itemEl = entry ? untrack(entry.element) : undefined
        if (entry && itemEl && !untrack(entry.disabled)) {
          event.preventDefault()
          itemEl.click()
        }
      }
      return
    }

    if (event.key === 'Escape' && untrack(filterCtx.query) !== '') {
      // Let Escape clear or close; in Base UI Escape closes the popup via document listener
      return
    }

    if (
      event.key === 'ArrowDown' ||
      event.key === 'ArrowUp' ||
      event.key === 'Home' ||
      event.key === 'End' ||
      event.key === 'ArrowRight' ||
      event.key === 'ArrowLeft'
    ) {
      // Allow ArrowLeft/ArrowRight cursor movement when query is non-empty unless submenu trigger
      if (
        (event.key === 'ArrowLeft' || event.key === 'ArrowRight') &&
        untrack(filterCtx.query) !== ''
      ) {
        const idx = untrack(ctx.highlightedIndex)
        const entry = idx !== null ? untrack(ctx.items)[idx] : undefined
        if (!entry?.isSubmenuTrigger && !untrack(ctx.nested)) {
          return
        }
      }
      if ((event.key === 'Home' || event.key === 'End') && untrack(filterCtx.query) !== '') {
        return
      }
      ctx.handlePopupKeyDown(event)
    }
  }

  function handlePointerDown() {
    filterCtx.setKeyboardModality(false)
  }

  function handleFocus() {
    filterCtx.setInputFocusVisible(true)
  }

  function handleBlur() {
    filterCtx.setInputFocusVisible(false)
  }

  const state: MenuInputState = {
    get highlighted() {
      return highlighted()
    },
  }

  const rest = omit(
    props,
    'id',
    'disabled',
    'ref',
    'onInput',
    'onCompositionStart',
    'onCompositionEnd',
    'onKeyDown',
    'onPointerDown',
    'onFocus',
    'onBlur',
  )

  return (
    <Render
      defaultTag="input"
      state={state}
      id={id()}
      type="text"
      role="searchbox"
      inputmode="search"
      autocomplete="off"
      spellcheck={false}
      autocorrect="off"
      autocapitalize="none"
      disabled={disabled()}
      aria-activedescendant={ctx.highlightedItemId()}
      aria-controls={ctx.listId() ?? ctx.popupId()}
      data-highlighted={highlighted()}
      value={composingValue() ?? filterCtx.query()}
      {...rest}
      name="search"
      form={NO_FORM_ID}
      ref={[props.ref, inputRef]}
      onInput={composeHandlers(props.onInput as any, handleInput)}
      onCompositionStart={composeHandlers(props.onCompositionStart, handleCompositionStart)}
      onCompositionEnd={composeHandlers(props.onCompositionEnd, handleCompositionEnd)}
      onKeyDown={composeHandlers(props.onKeyDown, handleKeyDown)}
      onPointerDown={composeHandlers(props.onPointerDown, handlePointerDown)}
      onFocus={composeHandlers(props.onFocus as any, handleFocus)}
      onBlur={composeHandlers(props.onBlur as any, handleBlur)}
    />
  )
}

export namespace MenuInput {
  export type State = MenuInputState
  export type Props = MenuInputProps
}
