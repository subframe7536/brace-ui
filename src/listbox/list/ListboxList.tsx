import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { ensureBaseUIEvent, invokeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import { createTypeahead } from '../../internals/typeahead'
import type { BaseUIComponentProps } from '../../internals/types'
import { useListboxRootContext } from '../root/ListboxRootContext'
import { domContains, getActiveElement, isMacPlatform } from '../utils/dom'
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
  let currentTypeaheadEvent: KeyboardEvent | null = null

  const typeahead = createTypeahead<number>({
    items: () => {
      const count = ctx.getCount()
      const indices: Array<number> = []
      for (let i = 0; i < count; i += 1) {
        indices.push(i)
      }
      return indices
    },
    getText: (index) => ctx.getLabelAt(index) ?? '',
    // Upstream Listbox typeahead matches disabled items too (it moves focus to them,
    // and with activateOnFocus clears selection).
    isDisabled: () => false,
    getActiveIndex: () => ctx.getActiveIndex() ?? -1,
    timeoutMs: 500,
    onMatch(index) {
      const event = currentTypeaheadEvent
      if (!event) {
        return
      }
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
      (event.key !== ' ' || (!event.shiftKey && typeahead.isTyping))
    )
  }

  ctx.setFinishPreventedKeyDown(() => {
    ctx.setPointerPressed(false)
    typeahead.reset()
  })

  createEffect(ctx.disabled, (isDisabled) => {
    if (isDisabled) {
      typeahead.reset()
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
        domContains(node, event.target)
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
    if (untrack(ctx.disabled) || !domContains(event.currentTarget, event.target)) {
      return
    }

    ctx.setPointerPressed(false)

    const prevented = baseEvent.baseUIHandlerPrevented === true

    if (!prevented && isTypeaheadKey(event)) {
      currentTypeaheadEvent = event
      try {
        typeahead.handleKeyDown(event)
      } finally {
        currentTypeaheadEvent = null
      }
    } else if (prevented || !KEYS_THAT_KEEP_TYPING.has(event.key)) {
      typeahead.reset()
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
          if (e.target !== matchedItem && domContains(e.currentTarget, e.target)) {
            typeahead.reset()
          }
        })
      }}
      onFocusOut={(event) => {
        invokeHandlers(event, props.onFocusOut, (e) => {
          if (
            !domContains(e.currentTarget, e.target) ||
            domContains(e.currentTarget, e.relatedTarget)
          ) {
            return
          }
          ctx.setPointerPressed(false)
          typeahead.reset()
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
          if (domContains(e.currentTarget, e.target)) {
            typeahead.reset()
          }
        })
      }}
      onPointerDown={(event) => {
        invokeHandlers(event, props.onPointerDown, (e) => {
          if (domContains(e.currentTarget, e.target)) {
            ctx.setPointerPressed(true)
          }
        })
      }}
      onPointerUp={(event) => {
        invokeHandlers(event, props.onPointerUp, (e) => {
          if (domContains(e.currentTarget, e.target)) {
            ctx.setPointerPressed(false)
          }
        })
      }}
      onPointerCancel={(event) => {
        invokeHandlers(event, props.onPointerCancel, (e) => {
          if (domContains(e.currentTarget, e.target)) {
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
