import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createChangeEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { REASONS } from '../../internals/reasons'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, ElementPropsOf, NativeButtonProps } from '../../internals/types'
import { createId } from '../../internals/utils'
import { useStepperItemContext } from '../item/StepperItemContext'
import { useStepperListContext } from '../list/StepperListContext'
import type { StepperRootOrientation, StepperStatus } from '../root/StepperRoot'
import { useStepperRootContext } from '../root/StepperRootContext'
import type { StepperTriggerRegistration } from '../root/StepperRootContext'

export interface StepperTriggerState extends Record<string, unknown> {
  /**
   * The component orientation.
   */
  orientation: StepperRootOrientation
  /**
   * The current status of the step.
   */
  status: StepperStatus
  /**
   * Whether the step is currently active.
   */
  active: boolean
  /**
   * Whether the step is completed.
   */
  completed: boolean
  /**
   * Whether the step is marked invalid.
   */
  invalid: boolean
  /**
   * Whether the trigger is disabled or blocked by linear progression.
   */
  disabled: boolean
  /**
   * The zero-based index of the step in the stepper list.
   */
  index: number
}

export interface StepperTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', StepperTriggerState> {
  /**
   * Whether this trigger should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

/**
 * An interactive button that activates its enclosing step.
 * Renders a `<button>` element.
 */
export function StepperTrigger(props: StepperTriggerProps): JSX.Element {
  const root = useStepperRootContext()
  const list = useStepperListContext()
  const item = useStepperItemContext()

  const disabled = (): boolean => Boolean(props.disabled || item.triggerDisabled())
  const nativeButton = (): boolean => props.nativeButton ?? true

  const id = createId(
    () => props.id ?? `${root.id()}-trigger-${String(item.value())}`,
    'stepper-trigger',
  )
  const [triggerElement, setTriggerElement] = createSignal<HTMLElement | null>(null)

  const triggerRegistration: StepperTriggerRegistration = {
    element: () => triggerElement() ?? undefined,
    disabled,
    id,
    value: item.value,
  }

  createEffect(
    () => triggerElement(),
    (el) => {
      if (!el) {
        return
      }
      return list.registerCompositeItem(triggerRegistration)
    },
  )

  let isPressing = false
  let isMainButton = false
  let cleanupPointerListeners: (() => void) | undefined

  onCleanup(() => {
    cleanupPointerListeners?.()
    cleanupPointerListeners = undefined
  })

  const button = createButtonBehavior({
    disabled,
    nativeButton,
    focusableWhenDisabled: () => true,
    tabIndex: () =>
      (props.tabindex === false ? undefined : props.tabindex) ??
      (root.navigationMode() === 'none' ? 0 : list.getItemTabIndex(triggerRegistration)),
    type: () => props.type,
  })

  const handleClick = (event: MouseEvent): void => {
    button.handleClick(event, (ev) => {
      if (untrack(item.active)) {
        return
      }
      const trigger = ev.currentTarget instanceof Element ? ev.currentTarget : undefined
      root.requestValueChange(
        untrack(item.value),
        createChangeEventDetails(REASONS.triggerPress, ev, trigger),
      )
    })
  }

  const handleFocus = (event: FocusEvent): void => {
    if (!untrack(disabled)) {
      const idx = untrack(list.compositeItems).indexOf(triggerRegistration)
      if (idx > -1) {
        list.setActiveIndex(idx)
      }
    }

    if (untrack(item.active) || untrack(disabled)) {
      return
    }

    if (untrack(root.activateOnFocus) && (!isPressing || isMainButton)) {
      const trigger = event.currentTarget instanceof Element ? event.currentTarget : undefined
      root.requestValueChange(
        untrack(item.value),
        createChangeEventDetails(REASONS.keyboard, event as unknown as KeyboardEvent, trigger),
      )
    }
  }

  const handlePointerDown = (event: PointerEvent): void => {
    if (untrack(item.active) || untrack(disabled)) {
      return
    }

    isPressing = true
    isMainButton = event.button === 0

    const doc =
      event.currentTarget instanceof Node
        ? (event.currentTarget.ownerDocument ?? document)
        : document

    cleanupPointerListeners?.()

    const handlePointerEnd = (): void => {
      isPressing = false
      isMainButton = false
      doc.removeEventListener('pointerup', handlePointerEnd)
      doc.removeEventListener('pointercancel', handlePointerEnd)
      cleanupPointerListeners = undefined
    }

    doc.addEventListener('pointerup', handlePointerEnd)
    doc.addEventListener('pointercancel', handlePointerEnd)
    cleanupPointerListeners = handlePointerEnd
  }

  const state: StepperTriggerState = {
    get orientation() {
      return root.orientation()
    },
    get status() {
      return item.status()
    },
    get active() {
      return item.active()
    },
    get completed() {
      return item.completed()
    },
    get invalid() {
      return item.invalid()
    },
    get disabled() {
      return disabled()
    },
    get index() {
      return item.index()
    },
  }

  const rest = omit(
    props,
    'disabled',
    'nativeButton',
    'id',
    'type',
    'tabindex',
    'ref',
    'onClick',
    'onFocus',
    'onPointerDown',
    'onKeyDown',
    'onKeyUp',
  )

  return (
    <Render
      defaultTag="button"
      state={state}
      id={id()}
      type={button.type()}
      role={button.role()}
      disabled={button.disabled()}
      aria-current={item.active() ? 'step' : undefined}
      aria-controls={root.getContentIdByValue(item.value())}
      aria-disabled={button.ariaDisabled()}
      aria-invalid={item.invalid() ? 'true' : undefined}
      tabindex={button.tabIndex()}
      data-status={item.status()}
      data-active={item.active()}
      data-completed={item.completed()}
      data-invalid={item.invalid()}
      data-disabled={button.dataDisabled()}
      data-orientation={root.orientation()}
      {...rest}
      ref={[props.ref, (el) => setTriggerElement(el as HTMLElement)]}
      onClick={composeHandlers(props.onClick, handleClick) as ElementPropsOf<'button'>['onClick']}
      onFocus={composeHandlers(props.onFocus, handleFocus) as ElementPropsOf<'button'>['onFocus']}
      onPointerDown={
        composeHandlers(
          props.onPointerDown,
          handlePointerDown,
        ) as ElementPropsOf<'button'>['onPointerDown']
      }
      onKeyDown={
        composeHandlers(
          props.onKeyDown,
          button.handleKeyDown,
        ) as ElementPropsOf<'button'>['onKeyDown']
      }
      onKeyUp={
        composeHandlers(props.onKeyUp, button.handleKeyUp) as ElementPropsOf<'button'>['onKeyUp']
      }
    />
  )
}

export namespace StepperTrigger {
  export type State = StepperTriggerState
  export type Props = StepperTriggerProps
}
