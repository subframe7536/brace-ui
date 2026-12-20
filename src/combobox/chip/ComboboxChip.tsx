import type { JSX } from '@solidjs/web'
import { omit, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { createElementRegistrationRef } from '../../internals/element-ref'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { useComboboxChipsContext } from '../chips/ComboboxChipsContext'
import { useComboboxRootContext } from '../root/ComboboxRootContext'
import { getChipNavigationKeys, getIndexAfterChipRemoval } from '../utils/parts'

import { ComboboxChipContextProvider } from './ComboboxChipContext'

export interface ComboboxChipState extends Record<string, unknown> {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /** Whether the component is readonly. */
  readOnly: boolean
}

export interface ComboboxChipProps extends BaseUIComponentProps<'div', ComboboxChipState> {}

/**
 * An individual chip that represents a value in a multiselectable input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxChip(props: ComboboxChipProps): JSX.Element {
  const ctx = useComboboxRootContext()
  const chipsCtx = useComboboxChipsContext()
  const direction = useDirection()
  const [chipRef, el] = createElementRegistrationRef<HTMLElement>((node) => {
    if (!chipsCtx) {
      return
    }
    return chipsCtx.registerChip(node)
  })

  const index = () => {
    const node = el()
    return node && chipsCtx ? chipsCtx.getChipIndex(node) : -1
  }

  function handleKeyDown(event: KeyboardEvent): number | undefined {
    const currentIndex = index()
    let nextIndex: number | undefined = currentIndex
    const [previousChipKey, nextChipKey] = getChipNavigationKeys(direction())
    const chips = chipsCtx?.getChips() ?? []

    if (event.key === previousChipKey) {
      event.preventDefault()
      nextIndex = currentIndex > 0 ? currentIndex - 1 : undefined
    } else if (event.key === nextChipKey) {
      event.preventDefault()
      nextIndex = currentIndex < chips.length - 1 ? currentIndex + 1 : undefined
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      const selected = Array.isArray(untrack(ctx.selectedValue)) ? untrack(ctx.selectedValue) : []
      nextIndex = getIndexAfterChipRemoval(currentIndex, selected.length)

      event.preventDefault()
      event.stopPropagation()

      ctx.setActiveIndex(null, 'keyboard', event)
      ctx.setSelectedValue(
        selected.filter((_: any, i: number) => i !== currentIndex),
        createChangeEventDetails('none', event),
      )
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      event.stopPropagation()
      nextIndex = undefined
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      event.stopPropagation()
      ctx.setOpen(true, createChangeEventDetails('list-navigation', event))
      nextIndex = undefined
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      nextIndex = undefined
    }

    return nextIndex
  }

  const state: ComboboxChipState = {
    get readOnly() {
      return ctx.readOnly()
    },
    get disabled() {
      return ctx.disabled()
    },
  }

  const rest = omit(props, 'ref', 'onKeyDown', 'onMouseDown')

  return (
    <ComboboxChipContextProvider value={{ index }}>
      <Render
        defaultTag="div"
        state={state}
        tabindex={props.tabindex ?? -1}
        aria-disabled={ctx.disabled() ? 'true' : undefined}
        data-readonly={ctx.readOnly()}
        data-disabled={ctx.disabled()}
        {...rest}
        ref={[props.ref, chipRef]}
        onMouseDown={composeHandlers(props.onMouseDown, () => {})}
        onKeyDown={composeHandlers(props.onKeyDown, (event) => {
          if (event.target !== event.currentTarget) {
            return
          }
          if (untrack(ctx.disabled) || untrack(ctx.readOnly)) {
            return
          }
          const nextIndex = handleKeyDown(event)
          if (nextIndex === undefined) {
            untrack(ctx.inputElement)?.focus()
          } else {
            queueMicrotask(() => {
              const targetChip = chipsCtx?.getChips()[nextIndex]
              if (targetChip) {
                targetChip.focus()
              } else {
                untrack(ctx.inputElement)?.focus()
              }
            })
          }
        })}
      />
    </ComboboxChipContextProvider>
  )
}

export namespace ComboboxChip {
  export type State = ComboboxChipState
  export type Props = ComboboxChipProps
}
