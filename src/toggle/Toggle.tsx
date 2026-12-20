import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, untrack } from 'solid-js'

import { createButtonBehavior } from '../internals/button-behavior'
import { createControllableValue } from '../internals/controllable-value'
import { createChangeEventDetails } from '../internals/event-details'
import type { BaseUIChangeEventDetails } from '../internals/event-details'
import { ensureBaseUIEvent, invokeHandlers } from '../internals/events'
import { REASONS } from '../internals/reasons'
import { Render } from '../internals/render'
import { useOptionalToggleGroupContext } from '../internals/toggle-group-context'
import type { BaseUIComponentProps, NativeButtonProps } from '../internals/types'
import { callHandler, createId } from '../internals/utils'
import { useToolbarItemContext, useToolbarRootContext } from '../toolbar/root/ToolbarRootContext'
import type { ToolbarCompositeItem } from '../toolbar/root/ToolbarRootContext'

export interface ToggleState extends Record<string, unknown> {
  /**
   * Whether the toggle is currently pressed.
   */
  pressed: boolean
  /**
   * Whether the toggle should ignore user interaction.
   */
  disabled: boolean
}

export type ToggleChangeEventReason = typeof REASONS.none

export type ToggleChangeEventDetails = BaseUIChangeEventDetails<ToggleChangeEventReason>

export interface ToggleProps<Value extends string = string>
  extends NativeButtonProps, BaseUIComponentProps<'button', ToggleState> {
  /**
   * Whether the toggle button is currently pressed.
   * This is the controlled counterpart of `defaultPressed`.
   */
  pressed?: boolean | undefined
  /**
   * Whether the toggle button is currently pressed.
   * This is the uncontrolled counterpart of `pressed`.
   * @default false
   */
  defaultPressed?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Callback fired when the pressed state is changed.
   */
  onPressedChange?: ((pressed: boolean, eventDetails: ToggleChangeEventDetails) => void) | undefined
  /**
   * A unique string that identifies the toggle when used
   * inside a toggle group.
   */
  value?: Value | undefined
}

/**
 * A two-state button that can be on or off.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toggle](https://base-ui.com/react/components/toggle)
 */
export function Toggle<Value extends string = string>(props: ToggleProps<Value>): JSX.Element {
  // `|| undefined` handles cases where value is falsy (i.e. "")
  const value = createId(() => props.value || undefined)
  const groupContext = useOptionalToggleGroupContext()
  const toolbarRoot = useToolbarRootContext(true)
  const isInsideToolbarItem = Boolean(useToolbarItemContext(true))
  const toolbarManaged = Boolean(groupContext && toolbarRoot && !isInsideToolbarItem)

  const disabled = () => Boolean(props.disabled || groupContext?.disabled())
  const isNativeButton = () => props.nativeButton ?? true

  const [pressed, setPressed] = createControllableValue<boolean, ToggleChangeEventDetails>({
    value: () => (groupContext ? groupContext.value().includes(value()) : props.pressed),
    defaultValue: () => Boolean(props.defaultPressed),
    onChange: (nextPressed, eventDetails) => {
      // `onPressedChange` runs before the group commits so that canceling here
      // can also veto the group value change, which shares this `eventDetails` object.
      props.onPressedChange?.(nextPressed, eventDetails)

      if (eventDetails.isCanceled) {
        return
      }

      const currentValue = value()
      if (currentValue) {
        groupContext?.setGroupValue(currentValue, nextPressed, eventDetails)
      }
    },
  })

  const [el, setEl] = createSignal<HTMLElement | null>(null)

  const compositeDisabled = (): boolean =>
    disabled() ||
    String(props['aria-disabled']) === 'true' ||
    untrack(el)?.getAttribute('aria-disabled') === 'true'

  const toolbarCompositeItem: ToolbarCompositeItem = {
    element: () => el() ?? undefined,
    disabled: compositeDisabled,
  }

  createEffect(el, (node) => {
    if (!node) {
      return
    }
    if (toolbarManaged && toolbarRoot) {
      return toolbarRoot.registerItem(toolbarCompositeItem)
    }
    if (groupContext?.registerItem) {
      return groupContext.registerItem(toolbarCompositeItem)
    }
  })

  const behavior = createButtonBehavior({
    disabled,
    composite: () => Boolean(groupContext || toolbarRoot),
    nativeButton: isNativeButton,
    tabIndex: () => {
      if (typeof props.tabindex === 'number' || typeof props.tabindex === 'string') {
        return props.tabindex
      }
      if (toolbarManaged && toolbarRoot) {
        return toolbarRoot.getItemTabIndex(toolbarCompositeItem)
      }
      if (groupContext?.getItemTabIndex) {
        return groupContext.getItemTabIndex(toolbarCompositeItem)
      }
      return undefined
    },
  })

  const state: ToggleState = {
    get disabled() {
      return disabled()
    },
    get pressed() {
      return pressed()
    },
  }

  const rest = omit(
    props,
    'nativeButton',
    'disabled',
    'pressed',
    'defaultPressed',
    'onPressedChange',
    'value',
    'form',
    'type',
    'tabindex',
    'onClick',
    'onMouseDown',
    'onPointerDown',
    'onKeyDown',
    'onKeyUp',
    'ref',
  )

  return (
    <Render
      defaultTag="button"
      state={state}
      type={behavior.type()}
      role={behavior.role()}
      disabled={behavior.disabled()}
      aria-disabled={behavior.ariaDisabled()}
      aria-pressed={pressed() ? 'true' : 'false'}
      data-pressed={pressed()}
      data-disabled={behavior.dataDisabled()}
      tabindex={behavior.tabIndex()}
      {...rest}
      ref={[props.ref, (node) => setEl(node as HTMLElement)]}
      onClick={(event) => {
        // oxlint-disable-next-line subf/solid-reactivity -- callback runs inside an event handler, not during render
        behavior.handleClick(event, () => {
          invokeHandlers(event, props.onClick, (ev) => {
            const nextPressed = !pressed()
            const details = createChangeEventDetails(REASONS.none, ev)
            setPressed(nextPressed, details)
          })
        })
      }}
      onMouseDown={(event) => {
        if (disabled()) {
          return
        }
        if (props.onMouseDown) {
          callHandler(ensureBaseUIEvent(event), props.onMouseDown)
        }
      }}
      onPointerDown={(event) => {
        if (disabled()) {
          event.preventDefault()
          return
        }
        if (props.onPointerDown) {
          callHandler(ensureBaseUIEvent(event), props.onPointerDown)
        }
      }}
      onKeyDown={(event) => {
        if (disabled()) {
          behavior.handleKeyDown(event)
          return
        }
        invokeHandlers(event, props.onKeyDown, behavior.handleKeyDown)
      }}
      onKeyUp={(event) => {
        if (disabled()) {
          return
        }
        invokeHandlers(event, props.onKeyUp, behavior.handleKeyUp)
      }}
    />
  )
}

export namespace Toggle {
  export type State = ToggleState
  export type Props<TValue extends string = string> = ToggleProps<TValue>
  export type ChangeEventReason = ToggleChangeEventReason
  export type ChangeEventDetails = ToggleChangeEventDetails
}
