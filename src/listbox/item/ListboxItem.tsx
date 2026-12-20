import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createElementRegistrationRef } from '../../internals/element-ref'
import { ensureBaseUIEvent, invokeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useListboxRootContext } from '../root/ListboxRootContext'
import { domContains, isMacPlatform } from '../utils/dom'
import { isMacToggleKey } from '../utils/listKeyCommand'

import { ListboxItemContextProvider } from './ListboxItemContext'

export interface ListboxItemState extends Record<string, unknown> {
  /**
   * Whether the item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
}

export interface ListboxItemProps
  extends NativeButtonProps, Omit<BaseUIComponentProps<'div', ListboxItemState>, 'id'> {
  children?: JSX.Element
  /**
   * A unique value that identifies this listbox item.
   * Keep the value stable across renders. For objects, reuse the same reference or pass a unique ID.
   */
  value: unknown
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Specifies the text label to use when the item is matched during keyboard text navigation.
   *
   * Defaults to the item text content if not provided.
   */
  label?: string | undefined
}

/**
 * An individual option in the listbox.
 * Renders a `<div>` element.
 */
export function ListboxItem(props: ListboxItemProps): JSX.Element {
  const ctx = useListboxRootContext()
  const [itemEl, setItemEl] = createSignal<HTMLElement | null>(null, { ownedWrite: true })

  const ownDisabled = () => Boolean(props.disabled)
  const disabled = () => ctx.disabled() || ownDisabled()
  const nativeButton = () => Boolean(props.nativeButton)

  const index = createMemo(() => ctx.getIndexForElement(itemEl()))
  const active = createMemo(() => {
    const idx = index()
    return idx !== -1 && ctx.isActive(idx)
  })
  const highlighted = createMemo(() => {
    const idx = index()
    return idx !== -1 && ctx.isHighlighted(idx)
  })
  const selected = createMemo(() => ctx.isSelected(props.value))

  let latestMetadata = {
    value: untrack(() => props.value),
    disabled: untrack(ownDisabled),
    label: untrack(() => props.label),
  }
  let repeatedPress = false

  // Track prop changes and update registered metadata.
  createEffect(
    () => ({
      el: itemEl(),
      value: props.value,
      ownDisabled: ownDisabled(),
      label: props.label,
    }),
    ({ el, value, ownDisabled: nextDisabled, label }) => {
      const affectsTabStop =
        !Object.is(latestMetadata.value, value) || latestMetadata.disabled !== nextDisabled
      if (!affectsTabStop && latestMetadata.label === label) {
        return
      }
      latestMetadata = { value, disabled: nextDisabled, label }
      if (el) {
        ctx.itemPropsChanged(el, latestMetadata, affectsTabStop)
      }
    },
  )

  // Reclaim focus if the list was holding it for this item across unmount/remount.
  createEffect(
    () => ({
      idx: index(),
      el: itemEl(),
      value: props.value,
    }),
    ({ idx, el, value }) => {
      if (idx !== -1 && el) {
        ctx.itemMounted(el, value)
      }
    },
  )

  // Attach capture listeners for Space/Enter repeat guard, disabled-item Option+Space,
  // and modifier-click text selection prevention.
  createEffect(itemEl, (el) => {
    if (!el) {
      return
    }
    const onKeyDownCapture = (event: KeyboardEvent) => {
      if (!domContains(el, event.target)) {
        return
      }
      repeatedPress =
        event.repeat && (event.key === ' ' || event.code === 'Space' || event.key === 'Enter')
      if (untrack(ownDisabled) && !untrack(ctx.disabled)) {
        handleItemKeyDown(event)
      }
    }
    const onMouseDownCapture = (event: MouseEvent) => {
      if (
        !untrack(ctx.disabled) &&
        event.button === 0 &&
        untrack(ctx.multiple) !== false &&
        (event.shiftKey || event.ctrlKey || event.metaKey) &&
        domContains(el, event.target)
      ) {
        event.preventDefault()
        try {
          ;(
            el as HTMLElement & {
              focus: (opts?: FocusOptions & { focusVisible?: boolean }) => void
            }
          ).focus({ preventScroll: true, focusVisible: false })
        } catch {
          el.focus({ preventScroll: true })
        }
      }
    }
    el.addEventListener('keydown', onKeyDownCapture, true)
    el.addEventListener('mousedown', onMouseDownCapture, true)
    return () => {
      el.removeEventListener('keydown', onKeyDownCapture, true)
      el.removeEventListener('mousedown', onMouseDownCapture, true)
    }
  })

  onCleanup(() => {
    const el = untrack(itemEl)
    if (el) {
      ctx.itemUnmounting(el, latestMetadata.value)
      ctx.unregisterItem(el)
    }
  })

  const button = createButtonBehavior({
    disabled,
    focusableWhenDisabled: () => true,
    composite: () => true,
    nativeButton,
    tabIndex: () => (active() && !ctx.disabled() ? 0 : -1),
  })

  function handleItemKeyDown(event: KeyboardEvent): void {
    const baseEvent = ensureBaseUIEvent(event)
    if (isMacToggleKey(event, { multiple: untrack(ctx.multiple), mac: isMacPlatform() })) {
      event.preventDefault()
      baseEvent.preventBaseUIHandler()
      if (!event.repeat) {
        ctx.pressItem(untrack(index), { shiftKey: event.shiftKey, ctrlKey: true }, event)
      }
    }
  }

  // Register through an effect rather than writing `itemEl` from the ref callback: the ref callback
  // runs inside <Render>'s effect, which also reads `active()` (derived from `itemEl`), so a direct
  // write would make that effect rewrite its own source (EFFECT_WRITES_OWN_SOURCE).
  const registerItemElement = createElementRegistrationRef<HTMLElement>((el) => {
    const prevEl = untrack(itemEl)
    latestMetadata = {
      value: untrack(() => props.value),
      disabled: untrack(ownDisabled),
      label: untrack(() => props.label),
    }
    setItemEl(el)
    if (prevEl && prevEl !== el) {
      ctx.replaceItemElement(prevEl, el, latestMetadata)
    } else {
      ctx.registerItem(el, latestMetadata)
    }
  })

  const state: ListboxItemState = {
    get disabled() {
      return disabled()
    },
    get selected() {
      return selected()
    },
    get highlighted() {
      return highlighted()
    },
  }

  const rest = omit(
    props,
    'value',
    'label',
    'disabled',
    'nativeButton',
    'ref',
    'onFocus',
    'onBlur',
    'onKeyDown',
    'onKeyUp',
    'onClick',
  )

  return (
    <ListboxItemContextProvider value={{ selected }}>
      <Render
        defaultTag="div"
        state={state}
        role="option"
        aria-selected={selected() ? 'true' : 'false'}
        aria-disabled={button.ariaDisabled()}
        tabindex={active() && !ctx.disabled() ? 0 : -1}
        {...(nativeButton() ? { type: button.type(), disabled: button.disabled() } : {})}
        data-selected={selected()}
        data-highlighted={highlighted()}
        data-disabled={disabled()}
        ref={[
          props.ref,
          registerItemElement,
        ]}
        onFocus={(event) => {
          invokeHandlers(event, props.onFocus, (e) => {
            if (domContains(e.currentTarget, e.target)) {
              ctx.focusItem(
                untrack(index),
                untrack(() => props.value),
                e,
              )
            }
          })
        }}
        onBlur={(event) => {
          invokeHandlers(event, props.onBlur, (e) => {
            if (!domContains(e.currentTarget, e.target)) {
              return
            }
            repeatedPress = false
            const listElement = untrack(ctx.listElement)
            const nextTarget = e.relatedTarget
            if (
              domContains(listElement, nextTarget) &&
              (nextTarget !== listElement || ctx.isHoldingFocus())
            ) {
              return
            }
            ctx.unhighlightItem(e)
          })
        }}
        onKeyDown={(event) => {
          const baseEvent = ensureBaseUIEvent(event)
          invokeHandlers(baseEvent, props.onKeyDown, (e) => {
            if (domContains(e.currentTarget, e.target)) {
              handleItemKeyDown(e)
              if (!e.baseUIHandlerPrevented) {
                button.handleKeyDown(e)
              }
            }
          })
          if (
            !untrack(ctx.disabled) &&
            baseEvent.baseUIHandlerPrevented &&
            domContains(event.currentTarget, event.target)
          ) {
            ctx.finishPreventedKeyDown()
          }
        }}
        onKeyUp={(event) => {
          invokeHandlers(event, props.onKeyUp, (e) => {
            if (domContains(e.currentTarget, e.target)) {
              repeatedPress = false
              button.handleKeyUp(e)
            }
          })
        }}
        onClick={(event) => {
          if (!domContains(event.currentTarget, event.target)) {
            return
          }
          if (untrack(disabled)) {
            event.preventDefault()
            return
          }
          invokeHandlers(event, props.onClick, (e) => {
            if (repeatedPress) {
              return
            }
            button.handleClick(e, () => {
              ctx.pressItem(
                untrack(index),
                {
                  shiftKey: e.shiftKey,
                  ctrlKey: e.ctrlKey || e.metaKey,
                },
                e,
              )
            })
          })
        }}
        {...rest}
      />
    </ListboxItemContextProvider>
  )
}

export namespace ListboxItem {
  export type Props = ListboxItemProps
  export type State = ListboxItemState
}
