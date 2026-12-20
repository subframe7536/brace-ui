import type { JSX } from '@solidjs/web'
import { createSignal, omit, untrack } from 'solid-js'

import { useManagedIdRegistration } from '../../collapsible/root/CollapsibleRootContext'
import { createButtonBehavior } from '../../internals/button-behavior'
import { composeHandlers, invokeHandlers } from '../../internals/events'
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
  useAccordionRootContext()
  const itemContext = useAccordionItemContext()
  const { collapsible } = itemContext

  const disabled = (): boolean => Boolean(props.disabled || collapsible.disabled())
  const isNativeButton = (): boolean => props.nativeButton ?? true

  const [triggerEl, setTriggerEl] = createSignal<HTMLElement | null>(null)
  const id = useManagedIdRegistration(
    () => props.id,
    itemContext.defaultTriggerId,
    itemContext.setTriggerId,
    triggerEl,
    () => props.render,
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
    'id',
    'ref',
    'disabled',
    'nativeButton',
    'tabindex',
    'type',
    'onClick',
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
      ref={[props.ref, (node) => setTriggerEl(node as HTMLElement)]}
      onMouseUp={props.onMouseUp ? composeHandlers(props.onMouseUp, () => {}) : undefined}
      onClick={(event) => {
        if (untrack(disabled)) {
          event.preventDefault()
          return
        }
        invokeHandlers(event, props.onClick, (e) => {
          button.handleClick(e, (ev) => collapsible.handleTrigger(ev))
        })
      }}
      onKeyDown={(event) => {
        if (untrack(disabled)) {
          button.handleKeyDown(event)
          return
        }
        invokeHandlers(event, props.onKeyDown, button.handleKeyDown)
      }}
      onKeyUp={(event) => {
        if (untrack(disabled)) {
          button.handleKeyUp(event)
          return
        }
        invokeHandlers(event, props.onKeyUp, button.handleKeyUp)
      }}
    />
  )
}

export namespace AccordionTrigger {
  export type State = AccordionTriggerState
  export type Props = AccordionTriggerProps
}
