import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit } from 'solid-js'

import { useManagedIdRegistration } from '../../collapsible/root/CollapsibleRootContext'
import { createButtonBehavior } from '../../internals/button-behavior'
import type { CompositeItem } from '../../internals/composite'
import { composeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { mergeGetterState } from '../../internals/utils'
import type { AccordionItemState } from '../item/AccordionItem'
import { useAccordionItemContext } from '../item/AccordionItemContext'
import { useAccordionRootContext } from '../root/AccordionRootContext'

export interface AccordionTriggerState extends AccordionItemState {}

export interface AccordionTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', AccordionTriggerState> {}

/**
 * A button that opens and closes the corresponding panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionTrigger(props: AccordionTriggerProps): JSX.Element {
  const rootContext = useAccordionRootContext()
  const itemContext = useAccordionItemContext()
  const { collapsible } = itemContext

  const disabled = (): boolean => Boolean(props.disabled || collapsible.disabled())
  const isNativeButton = (): boolean => props.nativeButton ?? true

  const [triggerEl, setTriggerEl] = createSignal<HTMLElement | null>(null)
  const triggerItem: CompositeItem = {
    element: () => triggerEl() ?? undefined,
    disabled,
  }

  createEffect(triggerEl, (el) => {
    if (!el) {
      return
    }
    return rootContext.registerTrigger(triggerItem)
  })

  const id = useManagedIdRegistration(
    () => props.id,
    itemContext.defaultTriggerId,
    itemContext.setTriggerId,
  )

  const button = createButtonBehavior({
    disabled,
    nativeButton: isNativeButton,
    tabIndex: () => props.tabindex,
    type: () => props.type,
  })

  const state: AccordionTriggerState = mergeGetterState(itemContext.state, {
    get disabled() {
      return disabled()
    },
  })

  const rest = omit(
    props,
    'ref',
    'id',
    'disabled',
    'nativeButton',
    'tabindex',
    'type',
    'onClick',
    'onFocus',
    'onKeyDown',
    'onKeyUp',
    'onMouseUp',
  )

  return (
    <Render
      defaultTag="button"
      state={state}
      id={id()}
      type={button.type()}
      disabled={button.disabled()}
      role={button.role()}
      tabindex={button.tabIndex()}
      aria-disabled={button.ariaDisabled()}
      aria-controls={
        collapsible.open() || collapsible.panelMounted() ? collapsible.panelId() : undefined
      }
      aria-expanded={collapsible.open() ? 'true' : 'false'}
      data-panel-open={collapsible.open()}
      data-disabled={button.dataDisabled()}
      data-orientation={itemContext.state.orientation}
      data-index={itemContext.state.index >= 0 ? String(itemContext.state.index) : undefined}
      data-starting-style={collapsible.transitionStatus() === 'starting'}
      data-ending-style={collapsible.transitionStatus() === 'ending'}
      {...rest}
      ref={[props.ref, (el) => setTriggerEl(el as HTMLElement)]}
      onMouseUp={props.onMouseUp ? composeHandlers(props.onMouseUp, () => {}) : undefined}
      onClick={composeHandlers(props.onClick, (event) => {
        button.handleClick(event, (e) => collapsible.handleTrigger(e))
      })}
      onFocus={composeHandlers(props.onFocus, () => {
        rootContext.focusTriggerItem(triggerItem)
      })}
      onKeyDown={composeHandlers(props.onKeyDown, (event) => {
        if (!rootContext.handleTriggerKeyDown(event)) {
          button.handleKeyDown(event)
        }
      })}
      onKeyUp={composeHandlers(props.onKeyUp, button.handleKeyUp)}
    />
  )
}

export namespace AccordionTrigger {
  export type State = AccordionTriggerState
  export type Props = AccordionTriggerProps
}
