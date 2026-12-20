import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { useDirection } from '../../internals/direction-context'
import { createChangeEventDetails, createGenericEventDetails } from '../../internals/event-details'
import { attachEventListener } from '../../internals/event-listener'
import { composeHandlers } from '../../internals/events'
import { getEventTarget, safelyChangePointerCapture } from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import type { BaseUIComponentProps } from '../../internals/types'
import type { SliderRootState } from '../root/SliderRoot'
import { useSliderRootContext } from '../root/SliderRootContext'
import { SLIDER_REASONS, clamp, getMidpoint } from '../utils/helpers'
import { resolveThumbCollision } from '../utils/resolveThumbCollision'
import { roundValueToStep } from '../utils/roundValueToStep'
import { validateMinimumDistance } from '../utils/validateMinimumDistance'

const INTENTIONAL_DRAG_COUNT_THRESHOLD = 2

interface Coords {
  x: number
  y: number
}

interface FingerState {
  value: number | Array<number>
  thumbIndex: number
  didSwap: boolean
}

function isTouchLikePointerType(pointerType: string | undefined): boolean {
  return pointerType === 'touch' || pointerType === 'pen'
}

function parseSize(value: string | null | undefined): number {
  const parsed = value !== undefined && value !== null ? Number.parseFloat(value) : 0
  return Number.isNaN(parsed) ? 0 : parsed
}

function getControlOffset(styles: CSSStyleDeclaration | null, vertical: boolean) {
  if (!styles) {
    return { start: 0, end: 0 }
  }

  const start = !vertical ? 'InlineStart' : 'Top'
  const end = !vertical ? 'InlineEnd' : 'Bottom'

  return {
    start: parseSize(styles[`border${start}Width`]) + parseSize(styles[`padding${start}`]),
    end: parseSize(styles[`border${end}Width`]) + parseSize(styles[`padding${end}`]),
  }
}

function getFingerCoords(event: TouchEvent | PointerEvent, touchId: number | null): Coords | null {
  if (touchId !== null && 'changedTouches' in event && event.changedTouches) {
    for (let i = 0; i < event.changedTouches.length; i += 1) {
      const touch = event.changedTouches[i]
      if (touch && touch.identifier === touchId) {
        return { x: touch.clientX, y: touch.clientY }
      }
    }
    return null
  }

  const pointerEvent = event as PointerEvent
  return { x: pointerEvent.clientX, y: pointerEvent.clientY }
}

export interface SliderControlState extends SliderRootState {}

export interface SliderControlProps extends BaseUIComponentProps<'div', SliderControlState> {}

function getThumbInput(el: Element | null | undefined): HTMLInputElement | null {
  return el?.querySelector<HTMLInputElement>('input[type="range"]') ?? null
}

/**
 * The clickable, interactive part of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderControl(props: SliderControlProps): JSX.Element {
  const root = useSliderRootContext()
  const direction = useDirection()

  const [controlElement, setControlElement] = createSignal<HTMLDivElement | null>(null)
  let styles: CSSStyleDeclaration | null = null
  let touchId: number | null = null
  let activePointerId: number | null = null
  let moveCount = 0
  let insetThumbOffset = 0
  let currentInteractionValue: number | Array<number> | null = null
  let pointerGesture = false
  let pressedValues: ReadonlyArray<number> | null = null
  let latestValues: ReadonlyArray<number> = untrack(() => root.state.values)
  let focusFrameId: number | undefined

  function updatePressedThumb(nextIndex: number): void {
    root.setPressedThumbIndex(nextIndex)
    if (!root.getThumbElements()[nextIndex]) {
      root.setPressedThumbCenterOffset(null)
    }
  }

  function resetPressedThumb(): void {
    root.setPressedThumbIndex(-1)
    root.setPressedThumbCenterOffset(null)
  }

  function isTargetDisabledThumb(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) {
      return false
    }
    return root.getThumbElements().some((thumbEl) => {
      if (!(thumbEl instanceof Element) || !thumbEl.contains(target)) {
        return false
      }
      return getThumbInput(thumbEl)?.disabled === true
    })
  }

  function getFingerState(fingerCoords: Coords): FingerState | null {
    const control = root.getControlElement()
    const thumbIndex = root.getPressedThumbIndex()
    const currentValues = untrack(() => root.state.values)

    if (!control || thumbIndex < 0 || thumbIndex >= currentValues.length) {
      if (thumbIndex >= currentValues.length) {
        currentInteractionValue = null
      }
      return null
    }

    const vertical = untrack(() => root.state.orientation) === 'vertical'
    const dir = untrack(direction)
    const currentMin = untrack(() => root.state.min)
    const currentMax = untrack(() => root.state.max)
    const currentStep = untrack(() => root.state.step)
    const isRange = currentValues.length > 1

    const { width, height, bottom, left, right } = control.getBoundingClientRect()
    const controlOffset = getControlOffset(styles, vertical)
    const currentInsetThumbOffset = insetThumbOffset
    const controlSize =
      (vertical ? height : width) -
      controlOffset.start -
      controlOffset.end -
      currentInsetThumbOffset * 2

    if (controlSize <= 0) {
      return null
    }

    const thumbCenterOffset = root.getPressedThumbCenterOffset() ?? 0
    const fingerX = fingerCoords.x - thumbCenterOffset
    const fingerY = fingerCoords.y - thumbCenterOffset

    const valueSize = vertical
      ? bottom - fingerY - controlOffset.end
      : (dir === 'rtl' ? right - fingerX : fingerX - left) - controlOffset.start

    const rawRescaled = clamp((valueSize - insetThumbOffset) / controlSize, 0, 1)
    const valueRescaled = untrack(() => root.state.reversed) ? 1 - rawRescaled : rawRescaled

    let newValue = (currentMax - currentMin) * valueRescaled + currentMin
    if (untrack(root.stepProp) !== 'any') {
      newValue = roundValueToStep(newValue, currentStep, currentMin)
    }
    newValue = clamp(newValue, currentMin, currentMax)

    if (!isRange) {
      return {
        value: untrack(root.isArrayValue) ? [newValue] : newValue,
        thumbIndex,
        didSwap: false,
      }
    }

    return resolveThumbCollision(
      untrack(root.thumbCollisionBehavior),
      currentValues,
      latestValues,
      pressedValues,
      thumbIndex,
      newValue,
      currentMin,
      currentMax,
      currentStep,
      untrack(() => root.state.minStepsBetweenValues),
    )
  }

  function startPressing(fingerCoords: Coords): void {
    const currentValues = untrack(() => root.state.values)
    const isRange = currentValues.length > 1
    const vertical = untrack(() => root.state.orientation) === 'vertical'
    const currentMax = untrack(() => root.state.max)

    pressedValues = isRange ? currentValues.slice() : null
    currentInteractionValue = null
    latestValues = currentValues

    const pressedThumbIndex = root.getPressedThumbIndex()
    let closestThumbIndex = pressedThumbIndex

    if (pressedThumbIndex > -1 && pressedThumbIndex < currentValues.length) {
      if (currentValues[pressedThumbIndex] === currentMax) {
        let candidateIndex = pressedThumbIndex
        while (candidateIndex > 0 && currentValues[candidateIndex - 1] === currentMax) {
          candidateIndex -= 1
        }
        closestThumbIndex = candidateIndex
      }
    } else {
      const axis = !vertical ? 'x' : 'y'
      let minDistance: number | undefined
      closestThumbIndex = -1

      for (let i = 0; i < root.getThumbElements().length; i += 1) {
        const thumbEl = root.getThumbElements()[i]
        if (thumbEl instanceof HTMLElement && !getThumbInput(thumbEl)?.disabled) {
          const midpoint = getMidpoint(thumbEl, vertical)
          const distance = Math.abs(fingerCoords[axis] - midpoint)
          if (minDistance === undefined || distance <= minDistance) {
            closestThumbIndex = i
            minDistance = distance
          }
        }
      }
    }

    if (closestThumbIndex > -1 && closestThumbIndex !== pressedThumbIndex) {
      updatePressedThumb(closestThumbIndex)
    }

    if (untrack(root.inset)) {
      const thumbEl = root.getThumbElements()[closestThumbIndex]
      if (thumbEl instanceof HTMLElement) {
        const thumbRect = thumbEl.getBoundingClientRect()
        const side = !vertical ? 'width' : 'height'
        insetThumbOffset = thumbRect[side] / 2
      }
    }
  }

  function focusThumb(thumbIndex: number): void {
    const input = getThumbInput(root.getThumbElements()[thumbIndex])
    if (!input) {
      return
    }
    input.focus({ preventScroll: true })
  }

  function setValueFromPointer(
    finger: FingerState,
    reason: typeof SLIDER_REASONS.trackPress | typeof SLIDER_REASONS.drag,
    nativeEvent: TouchEvent | PointerEvent,
  ): boolean {
    if (untrack(() => root.state.disabled || root.state.readOnly)) {
      return false
    }

    const applied = root.setValue(
      finger.value,
      createChangeEventDetails(reason, nativeEvent as never, undefined, {
        activeThumbIndex: finger.thumbIndex,
      }),
    )

    if (applied) {
      currentInteractionValue = finger.value
      latestValues = Array.isArray(finger.value) ? finger.value : [finger.value]

      if (finger.didSwap) {
        updatePressedThumb(finger.thumbIndex)
        focusThumb(finger.thumbIndex)
      }
    }

    return applied
  }

  const stopListening = (): void => {
    const control = root.getControlElement()
    if (activePointerId !== null && control?.hasPointerCapture?.(activePointerId)) {
      safelyChangePointerCapture(control, activePointerId, 'releasePointerCapture')
    }
    activePointerId = null

    const doc = control?.ownerDocument ?? (typeof document !== 'undefined' ? document : undefined)
    if (doc) {
      doc.removeEventListener('pointermove', handleTouchMove)
      doc.removeEventListener('pointerup', handleTouchEnd)
      doc.removeEventListener('pointercancel', handlePointerCancel)
      doc.removeEventListener('touchmove', handleTouchMove)
      doc.removeEventListener('touchend', handleTouchEnd)
      doc.removeEventListener('touchcancel', handleTouchCancel)
    }

    touchId = null
    pressedValues = null
    currentInteractionValue = null
    pointerGesture = false
  }

  const isMatchingPointerEvent = (nativeEvent: PointerEvent): boolean =>
    activePointerId === null ||
    typeof nativeEvent.pointerId !== 'number' ||
    nativeEvent.pointerId === activePointerId

  const handleTouchEnd = (nativeEvent: TouchEvent | PointerEvent): void => {
    if ('pointerId' in nativeEvent && !isMatchingPointerEvent(nativeEvent)) {
      return
    }

    if (untrack(() => root.state.disabled || root.state.readOnly)) {
      resetDragState()
      return
    }

    if (getFingerCoords(nativeEvent, touchId) === null) {
      return
    }

    root.setActive(-1)
    root.setDragging(false)
    root.setPressedThumbCenterOffset(null)

    const interactionValue = currentInteractionValue
    if (
      Array.isArray(interactionValue) &&
      interactionValue.length !== untrack(() => root.state.values).length
    ) {
      currentInteractionValue = null
    }

    if (currentInteractionValue !== null) {
      const commitReason = root.getLastChangeReason()
      root.onValueCommitted(
        currentInteractionValue,
        createGenericEventDetails(commitReason, nativeEvent as never),
      )
    }

    if (
      'pointerType' in nativeEvent &&
      root.getControlElement()?.hasPointerCapture?.(nativeEvent.pointerId)
    ) {
      try {
        root.getControlElement()?.releasePointerCapture(nativeEvent.pointerId)
      } catch {
        // Ignore release errors.
      }
    }

    root.setPressedThumbIndex(-1)
    stopListening()
  }

  const handleTouchMove = (nativeEvent: TouchEvent | PointerEvent): void => {
    if ('pointerId' in nativeEvent && !isMatchingPointerEvent(nativeEvent)) {
      return
    }

    if (untrack(() => root.state.disabled || root.state.readOnly)) {
      resetDragState()
      return
    }

    const fingerCoords = getFingerCoords(nativeEvent, touchId)
    if (fingerCoords === undefined || fingerCoords === null) {
      return
    }

    moveCount += 1

    if (nativeEvent.type === 'pointermove' && (nativeEvent as PointerEvent).buttons === 0) {
      handleTouchEnd(nativeEvent)
      return
    }

    const finger = getFingerState(fingerCoords)
    if (finger === undefined || finger === null) {
      return
    }

    if (
      validateMinimumDistance(
        finger.value,
        untrack(() => root.state.step),
        untrack(() => root.state.minStepsBetweenValues),
      )
    ) {
      if (!untrack(() => root.state.dragging) && moveCount > INTENTIONAL_DRAG_COUNT_THRESHOLD) {
        root.setDragging(true)
      }
      setValueFromPointer(finger, SLIDER_REASONS.drag, nativeEvent)
    }
  }

  const handlePointerCancel = (nativeEvent: PointerEvent): void => {
    if (!isMatchingPointerEvent(nativeEvent)) {
      return
    }
    cancelPendingFocus()
    if (touchId !== null) {
      return
    }
    handleTouchEnd(nativeEvent)
  }

  const handleTouchCancel = (nativeEvent: TouchEvent): void => {
    if (getFingerCoords(nativeEvent, touchId) === null) {
      return
    }
    cancelPendingFocus()
    handleTouchEnd(nativeEvent)
  }

  const handleTouchStart = (nativeEvent: TouchEvent): void => {
    const startedByPointer = pointerGesture
    pointerGesture = false

    if (untrack(() => root.state.disabled || root.state.readOnly)) {
      return
    }

    if (isTargetDisabledThumb(getEventTarget(nativeEvent))) {
      resetPressedThumb()
      return
    }

    const touch = nativeEvent.changedTouches[0]
    if (touch === undefined || touch === null) {
      return
    }

    touchId = touch.identifier

    if (!startedByPointer) {
      const fingerCoords = { x: touch.clientX, y: touch.clientY }
      startPressing(fingerCoords)

      const finger = getFingerState(fingerCoords)
      if (finger === undefined || finger === null) {
        return
      }

      focusThumb(finger.thumbIndex)
      setValueFromPointer(finger, SLIDER_REASONS.trackPress, nativeEvent)
      moveCount = 0
    }

    const doc = root.getControlElement()?.ownerDocument ?? document
    doc.addEventListener('touchmove', handleTouchMove, { passive: true })
    doc.addEventListener('touchend', handleTouchEnd, { passive: true })
    doc.addEventListener('touchcancel', handleTouchCancel, { passive: true })
  }

  createEffect(
    () => controlElement(),
    (el) => {
      if (!el) {
        return () => stopListening()
      }
      const unsub = attachEventListener(el, 'touchstart', handleTouchStart, { passive: true })
      return () => {
        unsub()
        if (focusFrameId !== undefined) {
          cancelAnimationFrame(focusFrameId)
          focusFrameId = undefined
        }
        stopListening()
      }
    },
  )

  const cancelPendingFocus = (): void => {
    if (focusFrameId !== undefined && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(focusFrameId)
      focusFrameId = undefined
    }
  }

  const resetDragState = (): void => {
    cancelPendingFocus()
    stopListening()
    root.setPressedThumbIndex(-1)
    root.setPressedThumbCenterOffset(null)
    if (untrack(() => root.state.dragging)) {
      root.setDragging(false)
    }
    if (untrack(() => root.state.activeThumbIndex) !== -1) {
      root.setActive(-1)
    }
  }

  createEffect(
    () => root.state.disabled || root.state.readOnly,
    (isNonInteractive) => {
      if (isNonInteractive) {
        resetDragState()
      }
    },
  )

  onCleanup(() => {
    if (focusFrameId !== undefined) {
      cancelAnimationFrame(focusFrameId)
    }
    resetDragState()
  })

  const assignRef = (el: HTMLDivElement): void => {
    root.setControlElement(el)
    setControlElement(el)
    if (styles === null && el.ownerDocument?.defaultView) {
      styles = el.ownerDocument.defaultView.getComputedStyle(el)
    }
  }

  const handlePointerDown = (
    event: PointerEvent & { currentTarget: HTMLDivElement; target: Element },
  ): void => {
    pointerGesture = false
    const control = root.getControlElement()
    const target = getEventTarget(event)

    if (
      !control ||
      untrack(() => root.state.disabled || root.state.readOnly) ||
      event.defaultPrevented ||
      !(target instanceof Element) ||
      event.button !== 0
    ) {
      return
    }

    if (isTargetDisabledThumb(target)) {
      resetPressedThumb()
      return
    }

    const fingerCoords = { x: event.clientX, y: event.clientY }
    startPressing(fingerCoords)

    const finger = getFingerState(fingerCoords)
    if (finger === undefined || finger === null) {
      return
    }

    const doc = control.ownerDocument ?? document
    const thumbEl = root.getThumbElements()[finger.thumbIndex]
    const pressedOnFocusedThumb = Boolean(
      thumbEl && doc.activeElement && thumbEl.contains(doc.activeElement),
    )

    if (pressedOnFocusedThumb) {
      cancelPendingFocus()
      event.preventDefault()
    } else if (typeof requestAnimationFrame === 'function') {
      cancelPendingFocus()
      focusFrameId = requestAnimationFrame(() => {
        focusFrameId = undefined
        if (!untrack(() => root.state.disabled) && untrack(controlElement)?.isConnected) {
          focusThumb(finger.thumbIndex)
        }
      })
    } else {
      focusThumb(finger.thumbIndex)
    }

    root.setDragging(true)

    const pressedOnAnyThumb = root.getPressedThumbCenterOffset() !== null
    if (!pressedOnAnyThumb) {
      setValueFromPointer(finger, SLIDER_REASONS.trackPress, event)
    }

    if (typeof event.pointerId === 'number') {
      activePointerId = event.pointerId
      safelyChangePointerCapture(control, event.pointerId, 'setPointerCapture')
    }

    moveCount = 0
    pointerGesture = isTouchLikePointerType(event.pointerType)
    doc.addEventListener('pointermove', handleTouchMove, { passive: true })
    doc.addEventListener('pointerup', handleTouchEnd)
    doc.addEventListener('pointercancel', handlePointerCancel)
  }

  const rest = omit(props, 'ref', 'onPointerDown')

  return (
    <Render
      defaultTag="div"
      state={root.state}
      data-base-ui-slider-control={root.renderBeforeHydration() ? '' : undefined}
      data-dragging={root.state.dragging}
      data-orientation={root.state.orientation}
      data-disabled={root.state.disabled}
      data-readonly={root.state.readOnly}
      data-reversed={root.state.reversed}
      data-valid={root.state.valid === true}
      data-invalid={root.state.valid === false}
      data-touched={root.state.touched}
      data-dirty={root.state.dirty}
      data-focused={root.state.focused}
      {...rest}
      ref={[props.ref, assignRef]}
      onPointerDown={composeHandlers(props.onPointerDown, handlePointerDown)}
    />
  )
}

export namespace SliderControl {
  export type State = SliderControlState
  export type Props = SliderControlProps
}
