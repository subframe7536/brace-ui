import type { JSX } from '@solidjs/web'
import { Show, omit } from 'solid-js'

import {
  createCollapsiblePanel,
  getPanelDimensionsStyle,
} from '../../collapsible/panel/CollapsiblePanel'
import { Render } from '../../internals/render'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps } from '../../internals/types'
import { mergeGetterState } from '../../internals/utils'
import type { AccordionItemState } from '../item/AccordionItem'
import { useAccordionItemContext } from '../item/AccordionItemContext'
import type { AccordionRoot } from '../root/AccordionRoot'
import { useAccordionRootContext } from '../root/AccordionRootContext'

import * as AccordionPanelCssVars from './AccordionPanelCssVars'

export interface AccordionPanelState extends AccordionItemState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface AccordionPanelProps
  extends
    BaseUIComponentProps<'div', AccordionPanelState>,
    Pick<AccordionRoot.Props, 'hiddenUntilFound' | 'keepMounted'> {}

/**
 * A collapsible panel with the accordion item contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionPanel(props: AccordionPanelProps): JSX.Element {
  const rootContext = useAccordionRootContext()
  const itemContext = useAccordionItemContext()
  const { collapsible } = itemContext

  const hiddenUntilFound = (): boolean => props.hiddenUntilFound ?? rootContext.hiddenUntilFound()
  const keepMounted = (): boolean => props.keepMounted ?? rootContext.keepMounted()

  const panel = createCollapsiblePanel({
    context: collapsible,
    id: () => props.id,
    render: () => props.render,
    hiddenUntilFound,
    keepMounted,
    heightVar: AccordionPanelCssVars.accordionPanelHeight,
  })

  const state: AccordionPanelState = mergeGetterState(itemContext.state, {
    get transitionStatus() {
      return collapsible.transitionStatus()
    },
  })

  const rest = omit(props, 'ref', 'id', 'hiddenUntilFound', 'keepMounted')

  return (
    <Show when={panel.shouldRender()}>
      <Render
        defaultTag="div"
        state={state}
        id={panel.panelId()}
        role="region"
        aria-labelledby={itemContext.triggerId()}
        hidden={panel.isHidden() ? (hiddenUntilFound() ? 'until-found' : true) : undefined}
        data-open={collapsible.open()}
        data-closed={!collapsible.open()}
        data-disabled={itemContext.state.disabled}
        data-orientation={itemContext.state.orientation}
        data-index={itemContext.state.index >= 0 ? String(itemContext.state.index) : undefined}
        data-starting-style={
          collapsible.transitionStatus() === 'starting' || panel.persistStartingStyle()
        }
        data-ending-style={collapsible.transitionStatus() === 'ending'}
        {...rest}
        ref={[props.ref, (el) => panel.setPanelEl(el as HTMLElement)]}
        baseStyle={getPanelDimensionsStyle(
          AccordionPanelCssVars.accordionPanelHeight,
          AccordionPanelCssVars.accordionPanelWidth,
          panel.dimensions(),
        )}
      />
    </Show>
  )
}

export namespace AccordionPanel {
  export type State = AccordionPanelState
  export type Props = AccordionPanelProps
}
