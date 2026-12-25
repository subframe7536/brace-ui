import type { JSX } from '@solidjs/web'
import { createEffect, createMemo, createSignal, omit } from 'solid-js'

import {
  createCollapsibleRoot,
  createManagedId,
} from '../../collapsible/root/CollapsibleRootContext'
import type { CollapsibleRootChangeEventDetails } from '../../collapsible/root/CollapsibleRootContext'
import type { CompositeItem } from '../../internals/composite'
import type { BaseUIChangeEventDetails } from '../../internals/event-details'
import type { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId, mergeGetterState } from '../../internals/utils'
import type { AccordionRootState } from '../root/AccordionRoot'
import { useAccordionRootContext } from '../root/AccordionRootContext'

import { AccordionItemProvider } from './AccordionItemContext'
import type { AccordionItemContextValue } from './AccordionItemContext'

export type AccordionItemChangeEventReason = typeof REASONS.triggerPress | typeof REASONS.none

export type AccordionItemChangeEventDetails =
  BaseUIChangeEventDetails<AccordionItemChangeEventReason>

export interface AccordionItemState extends AccordionRootState {
  /**
   * Whether the accordion item's panel is currently hidden.
   */
  hidden: boolean
  /**
   * The item index.
   */
  index: number
  /**
   * Whether the component is open.
   */
  open: boolean
}

export interface AccordionItemProps extends BaseUIComponentProps<'div', AccordionItemState> {
  /**
   * Whether the accordion item should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A unique value that identifies this accordion item.
   * If no value is provided, a unique ID will be generated automatically.
   * Use when controlling the accordion programmatically, or to set an initial
   * open state.
   */
  value?: any
  /**
   * Event handler called when the panel is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: AccordionItem.ChangeEventDetails) => void)
    | undefined
}

/**
 * Groups an accordion header with the corresponding panel.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionItem(props: AccordionItemProps): JSX.Element {
  const rootContext = useAccordionRootContext()

  const fallbackValue = createId(undefined, 'accordion-item')
  const value = (): unknown => (props.value !== undefined ? props.value : fallbackValue())
  const disabled = (): boolean => props.disabled || rootContext.disabled()
  const isOpen = createMemo((): boolean => rootContext.value().includes(value()))

  const [itemEl, setItemEl] = createSignal<HTMLElement | null>(null)
  const compositeItem: CompositeItem = {
    element: () => itemEl() ?? undefined,
    disabled,
  }

  createEffect(itemEl, (el) => {
    if (!el) {
      return
    }
    return rootContext.registerItem(compositeItem)
  })

  const index = createMemo((): number => rootContext.getItemIndex(compositeItem))

  const handleOpenChange = (
    nextOpen: boolean,
    eventDetails: CollapsibleRootChangeEventDetails,
  ): void => {
    props.onOpenChange?.(nextOpen, eventDetails)
    if (eventDetails.isCanceled) {
      return
    }
    rootContext.handleValueChange(value(), nextOpen, eventDetails)
  }

  const collapsible = createCollapsibleRoot({
    open: isOpen,
    defaultOpen: () => false,
    disabled,
    onOpenChange: handleOpenChange,
  })

  const {
    defaultId: defaultTriggerId,
    id: triggerId,
    setId: setTriggerId,
  } = createManagedId('accordion-trigger')

  const state: AccordionItemState = mergeGetterState(rootContext.state, {
    get hidden() {
      return !isOpen() && !collapsible.mounted()
    },
    get index() {
      return index()
    },
    get disabled() {
      return disabled()
    },
    get open() {
      return isOpen()
    },
  })

  const itemContext: AccordionItemContextValue = {
    collapsible,
    defaultTriggerId,
    state,
    setTriggerId,
    triggerId,
  }

  const rest = omit(props, 'ref', 'disabled', 'value', 'onOpenChange')

  return (
    <AccordionItemProvider value={itemContext}>
      <Render
        defaultTag="div"
        state={state}
        data-open={isOpen()}
        data-closed={!isOpen()}
        data-disabled={disabled()}
        data-orientation={rootContext.orientation()}
        data-index={index() >= 0 ? String(index()) : undefined}
        data-starting-style={collapsible.transitionStatus() === 'starting'}
        data-ending-style={collapsible.transitionStatus() === 'ending'}
        {...rest}
        ref={[props.ref, (el) => setItemEl(el as HTMLElement)]}
      />
    </AccordionItemProvider>
  )
}

export namespace AccordionItem {
  export type State = AccordionItemState
  export type Props = AccordionItemProps
  export type ChangeEventReason = AccordionItemChangeEventReason
  export type ChangeEventDetails = AccordionItemChangeEventDetails
}
