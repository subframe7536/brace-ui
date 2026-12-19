import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { ensureBaseUIEvent, invokeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useListboxRootContext } from '../root/ListboxRootContext'
import { domContains, getActiveElement, isMacPlatform, isWithinOwnListbox } from '../utils/dom'
import { createListboxTypeahead } from '../utils/listboxTypeahead'
import { resolveListKeyCommand } from '../utils/listKeyCommand'

const KEYS_THAT_KEEP_TYPING = new Set(['Shift', 'CapsLock', 'AltGraph', 'Dead'])

export interface ListboxListState extends Record<string, unknown> {
  /**
   * Whether the listbox is disabled.
   */
  disabled: boolean
  /**
   * The orientation of the listbox.
   */
  orientation: 'vertical' | 'horizontal'
}

export interface ListboxListProps extends BaseUIComponentProps<'div', ListboxListState> {}

/**
 * A container for the listbox items.
 * Renders a `<div>` element.
 */
export function ListboxList(props: ListboxListProps): JSX.Element {
  const ctx = useListboxRootContext()
  const direction = useDirection()
  const [listEl, setListEl] = createSignal<HTMLDivElement | null>(null, { ownedWrite: true })

  let matchedItem: HTMLElement | null = null

  const typeahead = createListboxTypeahead({
    getLabel: (index) => ctx.getLabelAt(index),
    getCount: () => ctx.getCount(),
    getActiveIndex: () => ctx.getActiveIndex(),
    resetMs: 500,
    onMatch(index, event) {
      event.preventDefault()
      matchedItem = ctx.getElementAt(index) ?? null
      const details = ctx.navigateToItem(index, event)
      matchedItem = null
      if (!details?.isPropagationAllowed) {
        event.stopPropagation()
      }
    },
  })

  function isTypeaheadKey(event: KeyboardEvent): boolean {
    return (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      (event.key !== ' ' || (!event.shiftKey && typeahead.isTyping()))
    )
  }

  ctx.setFinishPreventedKeyDown(() => {
    ctx.setPointerPressed(false)
    typeahead.endSession()
  })

  createEffect(ctx.disabled, (isDisabled) => {
    if (isDisabled) {
      typeahead.endSession()
    }
  })

  // Sync collection whenever items register/unregister/change or selection changes.
  createEffect(
    () => ({
      version: ctx.collectionVersion(),
      values: ctx.selectedValues(),
      el: listEl(),
    }),
    () => {
      ctx.syncRenderedItems()
    },
  )

  // Observe DOM child mutations (e.g. reordering via <For>) and attach capture keydown listener
  // to suppress Space activation on items while a typeahead session is active.
  createEffect(listEl, (node) => {
    if (!node) {
      return
    }
    const onKeyDownCapture = (event: KeyboardEvent) => {
      if (
        !untrack(ctx.disabled) &&
        event.key === ' ' &&
        isTypeaheadKey(event) &&
        isWithinOwnListbox(node, event.target, event)
      ) {
        event.preventDefault()
      }
    }
    node.addEventListener('keydown', onKeyDownCapture, true)

    const MutationObserverCtor =
      node.ownerDocument?.defaultView?.MutationObserver ??
      (typeof MutationObserver !== 'undefined' ? MutationObserver : undefined)
    let observer: MutationObserver | undefined
    if (MutationObserverCtor) {
      observer = new MutationObserverCtor(() => {
        ctx.syncRenderedItems()
      })
      observer.observe(node, { childList: true, subtree: true })
    }

    return () => {
      node.removeEventListener('keydown', onKeyDownCapture, true)
      observer?.disconnect()
    }
  })

  function handleKeyDown(
    event: KeyboardEvent & { currentTarget: HTMLDivElement; target: Element },
  ) {
    const baseEvent = ensureBaseUIEvent(event)
    if (untrack(ctx.disabled) || !isWithinOwnListbox(event.currentTarget, event.target, event)) {
      return
    }

    ctx.setPointerPressed(false)

    const prevented = baseEvent.baseUIHandlerPrevented === true

    if (!prevented && isTypeaheadKey(event)) {
      typeahead.handleKeyDown(event)
    } else if (prevented || !KEYS_THAT_KEEP_TYPING.has(event.key)) {
      typeahead.endSession()
    }

    const command = resolveListKeyCommand(event, {
      orientation: untrack(ctx.orientation),
      rtl: untrack(direction) === 'rtl',
      currentIndex: ctx.getActiveIndex(),
      count: ctx.getCount(),
      multiple: untrack(ctx.multiple),
      activateOnFocus: untrack(ctx.activateOnFocus),
      mac: isMacPlatform(),
    })
    if (command && !prevented) {
      event.preventDefault()
      ctx.runKeyCommand(command, event)
    }
  }

  const state: ListboxListState = {
    get disabled() {
      return ctx.disabled()
    },
    get orientation() {
      return ctx.orientation()
    },
  }

  const rest = omit(
    props,
    'ref',
    'onFocusIn',
    'onFocusOut',
    'onClick',
    'onPointerDown',
    'onPointerUp',
    'onPointerCancel',
    'onKeyDown',
  )

  return (
    <Render
      defaultTag="div"
      state={state}
      id={`${ctx.id()}-list`}
      role="listbox"
      aria-labelledby={ctx.labelId()}
      aria-multiselectable={ctx.multiple() ? 'true' : undefined}
      aria-disabled={ctx.disabled() ? 'true' : undefined}
      aria-orientation={ctx.orientation()}
      tabindex={-1}
      data-disabled={ctx.disabled()}
      data-orientation={ctx.orientation()}
      ref={[
        props.ref,
        (el: HTMLDivElement) => {
          setListEl(el)
          ctx.setListElement(el)
        },
      ]}
      onFocusIn={(event) => {
        invokeHandlers(event, props.onFocusIn, (e) => {
          if (e.target === e.currentTarget) {
            ctx.focusList()
          }
          if (e.target !== matchedItem && isWithinOwnListbox(e.currentTarget, e.target, e)) {
            typeahead.endSession()
          }
        })
      }}
      onFocusOut={(event) => {
        invokeHandlers(event, props.onFocusOut, (e) => {
          if (
            !isWithinOwnListbox(e.currentTarget, e.target, e) ||
            domContains(e.currentTarget, e.relatedTarget)
          ) {
            return
          }
          ctx.setPointerPressed(false)
          typeahead.endSession()
          ctx.leaveList(
            {
              unhighlight: e.target === e.currentTarget,
              resetTabStop: !domContains(e.currentTarget, getActiveElement(e.currentTarget)),
            },
            e,
          )
        })
      }}
      onClick={(event) => {
        invokeHandlers(event, props.onClick, (e) => {
          if (isWithinOwnListbox(e.currentTarget, e.target, e)) {
            typeahead.endSession()
          }
        })
      }}
      onPointerDown={(event) => {
        invokeHandlers(event, props.onPointerDown, (e) => {
          if (isWithinOwnListbox(e.currentTarget, e.target, e)) {
            ctx.setPointerPressed(true)
          }
        })
      }}
      onPointerUp={(event) => {
        invokeHandlers(event, props.onPointerUp, (e) => {
          if (isWithinOwnListbox(e.currentTarget, e.target, e)) {
            ctx.setPointerPressed(false)
          }
        })
      }}
      onPointerCancel={(event) => {
        invokeHandlers(event, props.onPointerCancel, (e) => {
          if (isWithinOwnListbox(e.currentTarget, e.target, e)) {
            ctx.setPointerPressed(false)
          }
        })
      }}
      onKeyDown={(event) => {
        const baseEvent = ensureBaseUIEvent(event)
        invokeHandlers(baseEvent, props.onKeyDown, () => {})
        handleKeyDown(baseEvent)
      }}
      {...rest}
    />
  )
}

export namespace ListboxList {
  export type Props = ListboxListProps
  export type State = ListboxListState
}
