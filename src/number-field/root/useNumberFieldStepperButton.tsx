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

import type {
  NumberFieldRepeatOptions,
  NumberFieldRoot,
  NumberFieldRootState,
} from './NumberFieldRoot'
import { useNumberFieldRootContext } from './NumberFieldRootContext'

const DEFAULT_SCROLL_DISTANCE = 8
const TOUCH_TIMEOUT = 50
const MAX_POINTER_MOVES_AFTER_TOUCH = 3
const SUPPRESSED_CLICK_TIMEOUT = 400
const MAX_SUPPRESSED_CLICKS = 8

const SELECT_NONE_STYLE: JSX.CSSProperties = {
  '-webkit-user-select': 'none',
  'user-select': 'none',
}

function isTouchLikePointerType(pointerType: string | undefined): boolean {
  return pointerType === 'touch' || pointerType === 'pen'
}

function isPointerTypeAllowedForRepeat(
  pointerType: string | undefined,
  allowed: NumberFieldRepeatOptions['pointerTypes'],
): boolean {
  if (allowed === undefined) {
    return !isTouchLikePointerType(pointerType)
  }
  if (allowed === 'all') {
    return true
  }
  if (Array.isArray(allowed)) {
    return allowed.some((type) => type === pointerType)
  }
  return allowed === pointerType
}

interface SuppressedClick {
  pointerId: number | null
  pointerType: string | undefined
  allowLegacyFallback: boolean
  timer: ReturnType<typeof setTimeout>
}

function getClickPointerId(event: MouseEvent): number | undefined {
  if ('pointerId' in event && typeof event.pointerId === 'number' && event.pointerId >= 0) {
    return event.pointerId
  }
  return undefined
}

function getClickPointerType(event: MouseEvent): string | undefined {
  if ('pointerType' in event && typeof event.pointerType === 'string' && event.pointerType !== '') {
    return event.pointerType
  }
  return undefined
}

function isPointerClickEvent(event: MouseEvent): boolean {
  return event.detail > 0 || getClickPointerType(event) !== undefined
}

function matchesSuppressedClick(event: MouseEvent, token: SuppressedClick): boolean {
  if (!isPointerClickEvent(event)) {
    return false
  }
  const clickPointerId = getClickPointerId(event)
  const clickPointerType = getClickPointerType(event)

  if (clickPointerId !== undefined && token.pointerId !== null) {
    return clickPointerId === token.pointerId
  }
  if (!token.allowLegacyFallback) {
    return false
  }
  if (clickPointerType !== undefined && token.pointerType !== undefined) {
    return clickPointerType === token.pointerType
  }
  return true
}

function isDomNode(target: EventTarget | null, buttonElement: HTMLElement): target is Node {
  const win = buttonElement.ownerDocument?.defaultView
  const nodeCtor = win?.Node ?? (typeof Node !== 'undefined' ? Node : undefined)
  return Boolean(nodeCtor && target instanceof nodeCtor)
}

function isShadowRootNode(node: Node): node is ShadowRoot {
  const win = node.ownerDocument?.defaultView
  const shadowRootCtor =
    win?.ShadowRoot ?? (typeof ShadowRoot !== 'undefined' ? ShadowRoot : undefined)
  return Boolean(shadowRootCtor && node instanceof shadowRootCtor)
}

function isShadowHostTarget(buttonElement: HTMLElement, target: EventTarget | null): boolean {
  if (!target) {
    return false
  }
  let root: Node = buttonElement.getRootNode()
  while (isShadowRootNode(root)) {
    if (root.host === target) {
      return true
    }
    root = root.host.getRootNode()
  }
  return false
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
  const suppressedClicks: Array<SuppressedClick> = []
  let pendingShadowReleaseCleanup: (() => void) | undefined
  let attachedReleaseWindow: Window | undefined

  const clearPendingShadowRelease = (): void => {
    if (pendingShadowReleaseCleanup) {
      pendingShadowReleaseCleanup()
      pendingShadowReleaseCleanup = undefined
    }
  }
  const [active, setActive] = createSignal(false)
  let isHolding = false
  let isPaused = false
  let isTouchingButton = false
  let activePointerId: number | null = null
  let activePointerType: string | undefined
  let activeButtonElement: HTMLElement | null = null
  let downCoords = { x: 0, y: 0 }
  let movesAfterTouch = 0
  let touchSettleTimer: ReturnType<typeof setTimeout> | undefined

  const removeSuppressedClickAt = (index: number): void => {
    const [removed] = suppressedClicks.splice(index, 1)
    if (removed) {
      clearTimeout(removed.timer)
    }
  }

  const clearAllSuppressedClicks = (): void => {
    while (suppressedClicks.length > 0) {
      removeSuppressedClickAt(suppressedClicks.length - 1)
    }
  }

  const invalidateSuppressedClicksOnPointerDown = (
    pointerId: number | null,
    pointerType: string | undefined,
  ): void => {
    const normalizedType = pointerType || undefined
    for (let i = suppressedClicks.length - 1; i >= 0; i -= 1) {
      const entry = suppressedClicks[i]
      if (!entry) {
        continue
      }
      entry.allowLegacyFallback = false
      const samePointerId = pointerId !== null && entry.pointerId === pointerId
      const sameUnidentifiedType =
        pointerId === null && entry.pointerId === null && entry.pointerType === normalizedType
      if (samePointerId || sameUnidentifiedType) {
        removeSuppressedClickAt(i)
      }
    }
  }

  const recordSuppressedClick = (
    pointerId: number | null,
    pointerType: string | undefined,
  ): void => {
    const normalizedType = pointerType || undefined
    invalidateSuppressedClicksOnPointerDown(pointerId, normalizedType)
    while (suppressedClicks.length >= MAX_SUPPRESSED_CLICKS) {
      removeSuppressedClickAt(0)
    }
    const token: SuppressedClick = {
      pointerId,
      pointerType: normalizedType,
      allowLegacyFallback: true,
      timer: setTimeout(() => {
        const index = suppressedClicks.indexOf(token)
        if (index !== -1) {
          suppressedClicks.splice(index, 1)
        }
      }, SUPPRESSED_CLICK_TIMEOUT),
    }
    suppressedClicks.push(token)
  }

  const clearTouchSettleTimer = (): void => {
    if (touchSettleTimer !== undefined) {
      clearTimeout(touchSettleTimer)
      touchSettleTimer = undefined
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
    throttleMs: () => untrack(root.repeatThrottle),
    isDisabled: () => untrack(disabled) || untrack(readOnly),
    manageGlobalRelease: false,
    contextMenuTarget: () => activeButtonElement,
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

  const attachReleaseListeners = (win: Window): void => {
    detachReleaseListeners()
    attachedReleaseWindow = win
    win.addEventListener('pointerup', handlePointerRelease, true)
    win.addEventListener('pointercancel', handlePointerRelease, true)
    win.addEventListener('blur', cancelHold)
  }

  const stopHold = (): void => {
    isHolding = false
    isPaused = false
    isTouchingButton = false
    activePointerId = null
    activePointerType = undefined
    activeButtonElement = null
    movesAfterTouch = 0
    clearTouchSettleTimer()
    detachReleaseListeners()
    pressAndHold.stop()
  }

  const cancelHold = (): void => {
    stopHold()
    setActive(false)
  }

  const handlePointerRelease = (nativeEvent: PointerEvent): void => {
    if (
      activePointerId !== null &&
      nativeEvent.pointerId !== undefined &&
      nativeEvent.pointerId !== activePointerId
    ) {
      return
    }
    if (
      activePointerId === null &&
      activePointerType !== undefined &&
      nativeEvent.pointerType !== undefined &&
      nativeEvent.pointerType !== activePointerType
    ) {
      return
    }
    const wasHolding = isHolding
    const wasPaused = isPaused
    const releasedPointerId = activePointerId
    const releasedPointerType = activePointerType
    const releasedButtonElement = activeButtonElement
    cancelHold()
    if (!wasHolding) {
      return
    }
    if (nativeEvent.type === 'pointerup' && !wasPaused) {
      if (
        releasedButtonElement === null ||
        !isDomNode(nativeEvent.target, releasedButtonElement) ||
        releasedButtonElement.contains(nativeEvent.target) ||
        (typeof nativeEvent.composedPath === 'function' &&
          nativeEvent.composedPath().includes(releasedButtonElement))
      ) {
        recordSuppressedClick(releasedPointerId, releasedPointerType)
      } else if (isShadowHostTarget(releasedButtonElement, nativeEvent.target)) {
        clearPendingShadowRelease()
        let timeoutId: ReturnType<typeof setTimeout> | undefined
        const onButtonPointerUp = (buttonEvent: Event): void => {
          if (buttonEvent !== nativeEvent) {
            return
          }
          cleanup()
          recordSuppressedClick(releasedPointerId, releasedPointerType)
        }
        const cleanup = (): void => {
          releasedButtonElement.removeEventListener('pointerup', onButtonPointerUp, true)
          if (timeoutId !== undefined) {
            clearTimeout(timeoutId)
            timeoutId = undefined
          }
          if (pendingShadowReleaseCleanup === cleanup) {
            pendingShadowReleaseCleanup = undefined
          }
        }
        releasedButtonElement.addEventListener('pointerup', onButtonPointerUp, true)
        pendingShadowReleaseCleanup = cleanup
        timeoutId = setTimeout(cleanup, 0)
      }
    }
    const committed = root.getLastChangedValue() ?? untrack(() => root.state.value)
    root.onValueCommitted(committed, createGenericEventDetails(pressReason, nativeEvent as never))
  }

  const startHold = (event: PointerEvent, win: Window, useRepeat: boolean): void => {
    pendingRawValue = commitValue(event)
    root.setLastChangedValue(null)
    if (!isTouchLikePointerType(event.pointerType)) {
      root.focusInput()
    }

    lastTriggerEvent = event
    isHolding = true
    isPaused = false
    setActive(true)
    attachReleaseListeners(win)

    if (useRepeat) {
      pressAndHold.start(event)
    } else {
      performStep()
    }
  }

  createEffect(
    () => Boolean(props.disabled || root.state.disabled || readOnly()),
    (isInactive) => {
      if (isInactive && (isHolding || touchSettleTimer !== undefined || activePointerId !== null)) {
        cancelHold()
      }
    },
  )

  createEffect(
    () => root.repeatEnabled(),
    (enabled) => {
      if (!enabled && (isHolding || touchSettleTimer !== undefined)) {
        clearTouchSettleTimer()
        pressAndHold.stop()
      }
    },
  )

  onCleanup(() => {
    stopHold()
    clearPendingShadowRelease()
    clearAllSuppressedClicks()
  })

  const handlePointerDown = (
    event: PointerEvent & { currentTarget: HTMLButtonElement; target: Element },
  ): void => {
    if (event.defaultPrevented || event.button !== 0) {
      return
    }

    if (isHolding || touchSettleTimer !== undefined || activePointerId !== null) {
      // Do not allow a second pointer to steal an already-owned hold or clear its click suppression.
      if (
        activePointerId !== null &&
        event.pointerId !== undefined &&
        event.pointerId !== activePointerId
      ) {
        return
      }
      if (
        activePointerId === null &&
        activePointerType !== undefined &&
        event.pointerType !== undefined &&
        event.pointerType !== activePointerType
      ) {
        return
      }
      cancelHold()
    }

    clearPendingShadowRelease()
    invalidateSuppressedClicksOnPointerDown(event.pointerId ?? null, event.pointerType)

    const isTouchLike = isTouchLikePointerType(event.pointerType)
    const repeatAllowed =
      untrack(root.repeatEnabled) &&
      isPointerTypeAllowedForRepeat(event.pointerType, untrack(root.repeatPointerTypes))

    // Touch/pen clicks arrive via `onClick` by default so scrolling isn't hijacked by pointerdown.
    if (isTouchLike && !repeatAllowed) {
      return
    }

    // Keep focus on the input (preventing duplicate `input-blur` commits) and prevent
    // mouse-focusing disabled stepper buttons.
    if (!isTouchLike) {
      event.preventDefault()
    }

    if (untrack(readOnly) || untrack(disabled)) {
      return
    }

    const win = event.currentTarget.ownerDocument?.defaultView ?? window
    activePointerId = event.pointerId ?? null
    activePointerType = event.pointerType
    activeButtonElement = event.currentTarget

    if (isTouchLike) {
      // Wait briefly before starting auto-repeat so quick taps and scroll gestures are not hijacked.
      downCoords = { x: event.clientX, y: event.clientY }
      movesAfterTouch = 0
      attachReleaseListeners(win)
      touchSettleTimer = setTimeout(() => {
        touchSettleTimer = undefined
        if (
          activePointerId === null ||
          movesAfterTouch >= MAX_POINTER_MOVES_AFTER_TOUCH ||
          untrack(disabled) ||
          untrack(readOnly) ||
          !untrack(root.repeatEnabled) ||
          !isPointerTypeAllowedForRepeat(event.pointerType, untrack(root.repeatPointerTypes))
        ) {
          cancelHold()
          return
        }
        startHold(event, win, true)
      }, TOUCH_TIMEOUT)
      return
    }

    startHold(event, win, repeatAllowed)
  }

  const handlePointerMove = (event: PointerEvent): void => {
    if (
      untrack(disabled) ||
      untrack(readOnly) ||
      !isTouchLikePointerType(event.pointerType) ||
      activePointerId === null
    ) {
      return
    }
    if (event.pointerId !== undefined && event.pointerId !== activePointerId) {
      return
    }

    movesAfterTouch += 1

    const dx = downCoords.x - event.clientX
    const dy = downCoords.y - event.clientY
    if (dx * dx + dy * dy > DEFAULT_SCROLL_DISTANCE * DEFAULT_SCROLL_DISTANCE) {
      cancelHold()
    }
  }

  const handleMouseLeave = (): void => {
    if (!isHolding || isTouchingButton || isTouchLikePointerType(activePointerType)) {
      return
    }
    isPaused = true
    setActive(false)
    pressAndHold.pause()
  }

  const handleMouseEnter = (): void => {
    if (
      !isHolding ||
      !isPaused ||
      isTouchingButton ||
      isTouchLikePointerType(activePointerType) ||
      untrack(disabled) ||
      untrack(readOnly)
    ) {
      return
    }
    isPaused = false
    setActive(true)
    if (
      !untrack(root.repeatEnabled) ||
      !isPointerTypeAllowedForRepeat(activePointerType, untrack(root.repeatPointerTypes))
    ) {
      return
    }
    pressAndHold.resume(lastTriggerEvent)
  }

  const handleClick = (
    event: MouseEvent & { currentTarget: HTMLButtonElement; target: Element },
  ): void => {
    const matchIndex = suppressedClicks.findIndex((token) => matchesSuppressedClick(event, token))
    if (matchIndex !== -1) {
      removeSuppressedClickAt(matchIndex)
      return
    }

    const isDisabled = untrack(disabled) || untrack(readOnly)
    if (event.defaultPrevented || isDisabled) {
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
    'onPointerMove',
    'onPointerCancel',
    'onTouchStart',
    'onTouchEnd',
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
      onTouchStart={composeHandlers(props.onTouchStart, () => {
        isTouchingButton = true
      })}
      onTouchEnd={composeHandlers(props.onTouchEnd, () => {
        isTouchingButton = false
      })}
      onPointerDown={composeHandlers(props.onPointerDown, handlePointerDown)}
      onPointerMove={composeHandlers(props.onPointerMove, handlePointerMove)}
      onPointerCancel={composeHandlers(props.onPointerCancel, handlePointerRelease)}
      onMouseLeave={composeHandlers(props.onMouseLeave, handleMouseLeave)}
      onMouseEnter={composeHandlers(props.onMouseEnter, handleMouseEnter)}
      onClick={composeHandlers(props.onClick, handleClick)}
      onKeyDown={composeHandlers(props.onKeyDown, buttonBehavior.handleKeyDown)}
      onKeyUp={composeHandlers(props.onKeyUp, buttonBehavior.handleKeyUp)}
    />
  )
}
