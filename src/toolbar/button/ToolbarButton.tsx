import type { JSX } from '@solidjs/web'
import { createSignal, omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { ensureBaseUIEvent, invokeHandlers } from '../../internals/events'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { callHandler } from '../../internals/utils'
import type { ToolbarRootState } from '../root/ToolbarRoot'
import {
  ToolbarItemContextProvider,
  useToolbarCompositeItem,
  useToolbarRootContext,
} from '../root/ToolbarRootContext'

export interface ToolbarButtonState extends ToolbarRootState {
  /**
   * Whether the component is disabled.
   */
  disabled: boolean
  /**
   * Whether the component remains focusable when disabled.
   */
  focusable: boolean
}

export interface ToolbarButtonProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ToolbarButtonState> {
  /**
   * When `true` the item is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * When `true` the item remains focusable when disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

/**
 * A button that can be used as-is or as a trigger for other components.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarButton(props: ToolbarButtonProps): JSX.Element {
  const rootContext = useToolbarRootContext()

  const disabled = (): boolean => Boolean(rootContext.disabled() || props.disabled)
  const focusableWhenDisabled = (): boolean => props.focusableWhenDisabled ?? true
  const orientation = () => rootContext.orientation()
  const isNativeButton = (): boolean => props.nativeButton ?? true

  const [buttonElement, setButtonElement] = createSignal<HTMLElement | null>(null)

  const { tabIndex } = useToolbarCompositeItem(
    buttonElement,
    () => disabled() && !focusableWhenDisabled(),
    () => props.tabindex,
  )

  const behavior = createButtonBehavior({
    disabled,
    focusableWhenDisabled,
    composite: () => true,
    nativeButton: isNativeButton,
    tabIndex,
    type: () =>
      props.type === 'button' || props.type === 'submit' || props.type === 'reset'
        ? props.type
        : undefined,
  })

  const state: ToolbarButtonState = {
    get disabled() {
      return disabled()
    },
    get orientation() {
      return orientation()
    },
    get focusable() {
      return focusableWhenDisabled()
    },
  }

  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'focusableWhenDisabled',
    'type',
    'tabindex',
    'ref',
    'onClick',
    'onMouseDown',
    'onPointerDown',
    'onKeyDown',
    'onKeyUp',
  )

  return (
    <ToolbarItemContextProvider value={{ registered: true }}>
      <Render
        defaultTag="button"
        state={state}
        type={behavior.type()}
        role={behavior.role()}
        disabled={behavior.disabled()}
        aria-disabled={behavior.ariaDisabled()}
        data-disabled={behavior.dataDisabled()}
        data-orientation={orientation()}
        data-focusable={focusableWhenDisabled()}
        tabindex={behavior.tabIndex()}
        {...rest}
        ref={[props.ref, (el) => setButtonElement(el as HTMLElement)]}
        onClick={(event) => {
          if (untrack(disabled)) {
            event.preventDefault()
            ensureBaseUIEvent(event).preventBaseUIHandler()
            return
          }
          // oxlint-disable-next-line subf/solid-reactivity -- callback runs inside an event handler, not during render
          behavior.handleClick(event, (ev) => {
            if (props.onClick) {
              callHandler(ensureBaseUIEvent(ev), props.onClick)
            }
          })
        }}
        onMouseDown={(event) => {
          if (untrack(disabled)) {
            ensureBaseUIEvent(event).preventBaseUIHandler()
            return
          }
          if (props.onMouseDown) {
            callHandler(ensureBaseUIEvent(event), props.onMouseDown)
          }
        }}
        onPointerDown={(event) => {
          if (untrack(disabled)) {
            event.preventDefault()
            ensureBaseUIEvent(event).preventBaseUIHandler()
            return
          }
          if (props.onPointerDown) {
            callHandler(ensureBaseUIEvent(event), props.onPointerDown)
          }
        }}
        onKeyDown={(event) => {
          if (untrack(disabled)) {
            behavior.handleKeyDown(event)
            const orient = untrack(rootContext.orientation)
            const isToolbarNavKey =
              event.key === 'Home' ||
              event.key === 'End' ||
              (orient === 'horizontal'
                ? event.key === 'ArrowLeft' || event.key === 'ArrowRight'
                : event.key === 'ArrowUp' || event.key === 'ArrowDown')
            if (!isToolbarNavKey) {
              ensureBaseUIEvent(event).preventBaseUIHandler()
            }
            return
          }
          invokeHandlers(event, props.onKeyDown, behavior.handleKeyDown)
        }}
        onKeyUp={(event) => {
          if (untrack(disabled)) {
            ensureBaseUIEvent(event).preventBaseUIHandler()
            return
          }
          invokeHandlers(event, props.onKeyUp, behavior.handleKeyUp)
        }}
      />
    </ToolbarItemContextProvider>
  )
}

export namespace ToolbarButton {
  export type State = ToolbarButtonState
  export type Props = ToolbarButtonProps
}
