import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { createButtonBehavior } from '../../internals/button-behavior'
import { createChangeEventDetails, createGenericEventDetails } from '../../internals/event-details'
import { composeHandlers } from '../../internals/events'
import { createPressAndHold } from '../../internals/press-and-hold'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { mergeGetterState } from '../../internals/utils'
import { NUMBER_FIELD_REASONS } from '../utils/constants'
import { parseNumber } from '../utils/parse'
import type { EventWithOptionalKeyState } from '../utils/types'

import type { NumberFieldRoot, NumberFieldRootState } from './NumberFieldRoot'
import { useNumberFieldRootContext } from './NumberFieldRootContext'

const SELECT_NONE_STYLE: JSX.CSSProperties = {
  '-webkit-user-select': 'none',
  'user-select': 'none',
}

function isTouchLikePointerType(pointerType: string | undefined): boolean {
  return pointerType === 'touch' || pointerType === 'pen'
}

export interface StepperButtonState extends NumberFieldRootState {
  /**
   * Whether the stepper button is currently pressed.
   */
  active: boolean
}

export type StepperButtonProps = NativeButtonProps &
  BaseUIComponentProps<'button', StepperButtonState>

/**
 * Shared implementation for the increment and decrement stepper buttons. They differ only in the
 * direction they step and the boundary (`max` vs `min`) at which they become disabled.
 */
export function useNumberFieldStepperButton(
  props: StepperButtonProps,
  isIncrement: boolean,
): JSX.Element {
  const root = useNumberFieldRootContext()

  const isAtBoundary = (): boolean => {
    const val = root.state.value
    if (val === undefined || val === null) {
      return false
    }
    return isIncrement ? val >= root.maxWithDefault() : val <= root.minWithDefault()
  }

  const disabled = (): boolean => Boolean(props.disabled || root.state.disabled || isAtBoundary())
  const readOnly = (): boolean => root.state.readOnly
  const isNative = (): boolean => props.nativeButton ?? true

  const pressReason: NumberFieldRoot.ChangeEventReason = isIncrement
    ? NUMBER_FIELD_REASONS.incrementPress
    : NUMBER_FIELD_REASONS.decrementPress

  const buttonBehavior = createButtonBehavior({
    disabled: () => disabled() || readOnly(),
    focusableWhenDisabled: () => true,
    nativeButton: isNative,
    tabIndex: () => (typeof props.tabindex === 'boolean' ? -1 : (props.tabindex ?? -1)),
    type: () => (props.type as 'button' | 'submit' | 'reset' | undefined) ?? 'button',
  })

  let lastTriggerEvent: PointerEvent | MouseEvent | undefined
  let pendingRawValue: number | null = null
  let skipNextClick = false
  let attachedReleaseWindow: Window | undefined
  const [active, setActive] = createSignal(false)
  let isHolding = false
  let isPaused = false
  let resumeTimer: ReturnType<typeof setInterval> | undefined

  const clearResumeTimer = (): void => {
    if (resumeTimer !== undefined) {
      clearInterval(resumeTimer)
      resumeTimer = undefined
    }
  }

  const performStep = (): void => {
    const triggerEvent = lastTriggerEvent
    const currentValue = pendingRawValue ?? undefined
    pendingRawValue = null
    const amount = root.getStepAmount(triggerEvent as EventWithOptionalKeyState)
    root.incrementValue(amount, {
      direction: isIncrement ? 1 : -1,
      currentValue,
      event: triggerEvent,
      reason: pressReason,
    })
  }

  function commitValue(nativeEvent: MouseEvent): number | null {
    const shouldCommitInputValue = !root.getAllowInputSync()
    root.setAllowInputSync(true)

    if (!shouldCommitInputValue) {
      root.setLastChangedValue(untrack(() => root.state.value))
      return null
    }

    const parsedValue = parseNumber(
      untrack(() => root.state.inputValue),
      untrack(root.locale),
      untrack(root.format),
    )

    if (parsedValue !== null) {
      const details = createChangeEventDetails(pressReason, nativeEvent as never)
      root.setValue(parsedValue, details)
      if (!details.isCanceled) {
        return parsedValue
      }
    }
    return null
  }

  const pressAndHold = createPressAndHold({
    initialDelayMs: () => untrack(root.repeatDelay),
    repeatIntervalMs: () => untrack(root.repeatInterval),
    isDisabled: () => untrack(disabled) || untrack(readOnly),
    onStep: performStep,
  })

  const detachReleaseListeners = (): void => {
    if (!attachedReleaseWindow) {
      return
    }
    attachedReleaseWindow.removeEventListener('pointerup', handlePointerRelease, true)
    attachedReleaseWindow.removeEventListener('pointercancel', handlePointerRelease, true)
    attachedReleaseWindow.removeEventListener('blur', cancelHold)
    attachedReleaseWindow = undefined
  }

  const stopHold = (): void => {
    isHolding = false
    isPaused = false
    clearResumeTimer()
    detachReleaseListeners()
    pressAndHold.stop()
  }

  const cancelHold = (): void => {
    stopHold()
    setActive(false)
  }

  const handlePointerRelease = (nativeEvent: PointerEvent): void => {
    cancelHold()
    const committed = root.getLastChangedValue() ?? untrack(() => root.state.value)
    root.onValueCommitted(committed, createGenericEventDetails(pressReason, nativeEvent as never))
  }

  createEffect(
    () => Boolean(props.disabled || root.state.disabled || readOnly()),
    (isInactive) => {
      if (isInactive && isHolding) {
        cancelHold()
      }
    },
  )

  createEffect(
    () => root.repeatEnabled(),
    (enabled) => {
      if (!enabled && isHolding) {
        clearResumeTimer()
        pressAndHold.stop()
      }
    },
  )

  onCleanup(stopHold)

  const handlePointerDown = (
    event: PointerEvent & { currentTarget: HTMLButtonElement; target: Element },
  ): void => {
    if (event.defaultPrevented || event.button !== 0) {
      return
    }

    // Touch clicks arrive via `onClick` so scrolling isn't hijacked by pointerdown.
    if (isTouchLikePointerType(event.pointerType)) {
      skipNextClick = false
      return
    }

    // Keep focus on the input (preventing duplicate `input-blur` commits) and prevent
    // mouse-focusing disabled stepper buttons.
    event.preventDefault()

    if (untrack(readOnly) || untrack(disabled)) {
      return
    }

    pendingRawValue = commitValue(event)
    root.setLastChangedValue(null)
    root.focusInput()

    lastTriggerEvent = event
    skipNextClick = true
    isHolding = true
    isPaused = false
    setActive(true)
    clearResumeTimer()

    const win = event.currentTarget.ownerDocument?.defaultView ?? window
    detachReleaseListeners()
    attachedReleaseWindow = win
    win.addEventListener('pointerup', handlePointerRelease, true)
    win.addEventListener('pointercancel', handlePointerRelease, true)
    win.addEventListener('blur', cancelHold)

    if (untrack(root.repeatEnabled)) {
      pressAndHold.start(event)
    } else {
      performStep()
    }
  }

  const handleMouseLeave = (): void => {
    if (!isHolding) {
      return
    }
    isPaused = true
    setActive(false)
    clearResumeTimer()
    pressAndHold.stop()
  }

  const handleMouseEnter = (): void => {
    if (!isHolding || !isPaused || untrack(disabled) || untrack(readOnly)) {
      return
    }
    isPaused = false
    setActive(true)
    clearResumeTimer()
    if (!untrack(root.repeatEnabled)) {
      return
    }
    resumeTimer = setInterval(() => {
      if (
        !isHolding ||
        isPaused ||
        !untrack(root.repeatEnabled) ||
        untrack(disabled) ||
        untrack(readOnly)
      ) {
        clearResumeTimer()
        return
      }
      performStep()
    }, untrack(root.repeatInterval))
  }

  const handleClick = (
    event: MouseEvent & { currentTarget: HTMLButtonElement; target: Element },
  ): void => {
    const shouldSkip = skipNextClick
    skipNextClick = false

    const isDisabled = untrack(disabled) || untrack(readOnly)
    if (event.defaultPrevented || isDisabled || shouldSkip) {
      return
    }

    const rawValue = commitValue(event)

    const amount = root.getStepAmount(event)
    const prev = untrack(() => root.state.value)

    root.incrementValue(amount, {
      direction: isIncrement ? 1 : -1,
      currentValue: rawValue ?? undefined,
      event,
      reason: pressReason,
    })

    const committed = root.getLastChangedValue() ?? untrack(() => root.state.value)
    if (committed !== prev) {
      root.onValueCommitted(committed, createGenericEventDetails(pressReason, event as never))
    }
  }

  const buttonState: StepperButtonState = mergeGetterState(root.state, {
    get disabled() {
      return disabled()
    },
    get active() {
      return active()
    },
  })

  const rest = omit(
    props,
    'disabled',
    'nativeButton',
    'tabindex',
    'type',
    'onClick',
    'onMouseDown',
    'onPointerDown',
    'onMouseLeave',
    'onMouseEnter',
    'onKeyDown',
    'onKeyUp',
  )

  return (
    <Render
      defaultTag="button"
      state={buttonState}
      type={buttonBehavior.type()}
      role={buttonBehavior.role()}
      disabled={buttonBehavior.disabled()}
      aria-disabled={buttonBehavior.ariaDisabled()}
      aria-label={props['aria-label'] ?? (isIncrement ? 'Increase' : 'Decrease')}
      aria-controls={root.id()}
      tabindex={props.tabindex ?? -1}
      data-active={active()}
      data-scrubbing={buttonState.scrubbing}
      data-disabled={disabled()}
      data-readonly={readOnly()}
      data-required={buttonState.required}
      data-valid={buttonState.valid === true}
      data-invalid={buttonState.valid === false}
      data-touched={buttonState.touched}
      data-dirty={buttonState.dirty}
      data-filled={buttonState.filled}
      data-focused={buttonState.focused}
      {...rest}
      baseStyle={SELECT_NONE_STYLE}
      onMouseDown={composeHandlers(props.onMouseDown, (event: MouseEvent) => {
        if (event.button === 0) {
          event.preventDefault()
        }
      })}
      onPointerDown={composeHandlers(props.onPointerDown, handlePointerDown)}
      onMouseLeave={composeHandlers(props.onMouseLeave, handleMouseLeave)}
      onMouseEnter={composeHandlers(props.onMouseEnter, handleMouseEnter)}
      onClick={composeHandlers(props.onClick, handleClick)}
      onKeyDown={composeHandlers(props.onKeyDown, buttonBehavior.handleKeyDown)}
      onKeyUp={composeHandlers(props.onKeyUp, buttonBehavior.handleKeyUp)}
    />
  )
}
