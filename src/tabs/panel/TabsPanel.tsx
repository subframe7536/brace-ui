import type { JSX } from '@solidjs/web'
import { Show, createEffect, createSignal, omit } from 'solid-js'

import { Render } from '../../internals/render'
import { createRenderedId } from '../../internals/rendered-id'
import { createTransitionStatus } from '../../internals/transition-status'
import type { TransitionStatus } from '../../internals/transition-status'
import type { BaseUIComponentProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import type { TabsRootState } from '../root/TabsRoot'
import { useTabsRootContext } from '../root/TabsRootContext'
import type { TabsPanelRegistration } from '../root/TabsRootContext'
import type { TabsTabValue } from '../tab/TabsTab'

export interface TabsPanelMetadata {
  id?: string | undefined
  value: TabsTabValue
}

export interface TabsPanelState extends TabsRootState {
  /**
   * Whether the component is hidden.
   */
  hidden: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface TabsPanelProps extends Omit<BaseUIComponentProps<'div', TabsPanelState>, 'value'> {
  /**
   * The value of the TabPanel. It will be shown when the Tab with the corresponding value is active.
   */
  value: TabsTabValue
  /**
   * Whether to keep the HTML element in the DOM while the panel is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
}

/**
 * A panel displayed when the corresponding tab is active.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsPanel(props: TabsPanelProps): JSX.Element {
  const root = useTabsRootContext()

  const id = createId(() => props.id, 'tabpanel')
  const [panelElement, setPanelElement] = createSignal<HTMLDivElement | null>(null)

  const open = (): boolean => props.value === root.value()
  const transition = createTransitionStatus({ open })
  const transitionRef = transition.createElementRef()
  const hidden = (): boolean => !transition.mounted()
  const keepMounted = (): boolean => Boolean(props.keepMounted)
  const shouldRender = (): boolean => keepMounted() || transition.mounted()

  const panelItem: TabsPanelRegistration = {
    element: () => panelElement() ?? undefined,
  }

  createEffect(
    () => (shouldRender() ? panelElement() : null),
    (el) => {
      if (!el) {
        return
      }
      return root.registerPanel(panelItem)
    },
  )

  const renderedId = createRenderedId({
    element: () => (shouldRender() ? panelElement() : null),
    fallbackId: id,
    render: () => props.render,
  })

  createEffect(
    () => ({
      panelId: renderedId(),
      panelValue: props.value,
      shouldRegister: !hidden() || keepMounted(),
    }),
    ({ panelId, panelValue, shouldRegister }) => {
      if (!shouldRegister || !panelId) {
        return
      }
      return root.registerMountedTabPanel(panelValue, panelId)
    },
  )

  const panelIndex = (): number => root.getPanelIndex(panelItem)

  const state: TabsPanelState = {
    get hidden() {
      return hidden()
    },
    get orientation() {
      return root.orientation()
    },
    get tabActivationDirection() {
      return root.tabActivationDirection()
    },
    get transitionStatus() {
      return transition.transitionStatus()
    },
  }

  const rest = omit(props, 'value', 'keepMounted', 'id', 'tabindex', 'ref')

  return (
    <Show when={shouldRender()}>
      <Render
        defaultTag="div"
        state={state}
        role="tabpanel"
        id={id()}
        aria-labelledby={root.getTabIdByPanelValue(props.value) || undefined}
        hidden={hidden()}
        tabindex={props.tabindex ?? (open() ? 0 : -1)}
        inert={!open() ? true : undefined}
        data-index={panelIndex() >= 0 ? panelIndex() : undefined}
        data-hidden={hidden()}
        data-orientation={root.orientation()}
        data-activation-direction={root.tabActivationDirection()}
        data-starting-style={transition.transitionStatus() === 'starting'}
        data-ending-style={transition.transitionStatus() === 'ending'}
        {...rest}
        ref={[props.ref, transitionRef, (el) => setPanelElement(el as HTMLDivElement)]}
      />
    </Show>
  )
}

export namespace TabsPanel {
  export type Metadata = TabsPanelMetadata
  export type State = TabsPanelState
  export type Props = TabsPanelProps
}
