import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, omit, onCleanup, untrack } from 'solid-js'

import { createGenericEventDetails } from '../../internals/event-details'
import { attachEventListener } from '../../internals/event-listener'
import { composeHandlers } from '../../internals/events'
import { getEventTarget, isGeckoEngine, isWebKitEngine } from '../../internals/overlay/dom'
import { Render } from '../../internals/render'
import { createTimeout } from '../../internals/timeout-manager'
import type { BaseUIComponentProps } from '../../internals/types'
import type { NumberFieldRootState } from '../root/NumberFieldRoot'
import { useNumberFieldRootContext } from '../root/NumberFieldRootContext'
import { NUMBER_FIELD_REASONS } from '../utils/constants'
import { getViewportRect } from '../utils/getViewportRect'

import { NumberFieldScrubAreaContextProvider } from './NumberFieldScrubAreaContext'
import type { NumberFieldScrubAreaContextValue } from './NumberFieldScrubAreaContext'

const SCRUB_AREA_STYLE: JSX.CSSProperties = {
  'touch-action': 'none',
  '-webkit-user-select': 'none',
  'user-select': 'none',
}

export interface NumberFieldScrubAreaState extends NumberFieldRootState {}

export interface NumberFieldScrubAreaProps extends BaseUIComponentProps<
  'span',
  NumberFieldScrubAreaState
> {
  /**
   * Cursor movement direction in the scrub area.
   * @default 'horizontal'
   */
  direction?: 'horizontal' | 'vertical' | undefined
  /**
   * Determines how many pixels the cursor must move before the value changes.
   * A higher value will make scrubbing less sensitive.
   * @default 2
   */
  pixelSensitivity?: number | undefined
  /**
   * If specified, determines the distance that the cursor may move from the center
   * of the scrub area before it will loop back around.
   */
  teleportDistance?: number | undefined
}

function updateCursorTransform(virtualCursor: HTMLSpanElement, x: number, y: number): void {
  const win = virtualCursor.ownerDocument?.defaultView ?? window
  const scale = win.visualViewport?.scale ?? 1
  virtualCursor.style.transform = `translate3d(${x}px,${y}px,0) scale(${1 / scale})`
}

const wrap = (coord: number, halfSize: number, low: number, high: number) => {
  if (coord + halfSize < low) {
    return high - halfSize
  }
  if (coord + halfSize > high) {
    return low - halfSize
  }
  return coord
}

const handleTouchStart = (event: TouchEvent) => {
  if (event.touches.length === 1) {
    event.preventDefault()
  }
}

/**
 * An interactive area where the user can click and drag to change the field value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function NumberFieldScrubArea(props: NumberFieldScrubAreaProps): JSX.Element {
  const root = useNumberFieldRootContext()

  const direction = () => props.direction ?? 'horizontal'
  const pixelSensitivity = () => props.pixelSensitivity ?? 2
  const teleportDistance = () => props.teleportDistance

  const [scrubAreaEl, setScrubAreaEl] = createSignal<HTMLSpanElement | null>(null)
  let scrubAreaNode: HTMLSpanElement | null = null
  let scrubAreaCursorEl: HTMLSpanElement | null = null

  let scrubbingActive = false
  let didMove = false
  let pointerDownTarget: EventTarget | null = null
  let nativeClickReceived = false
  let virtualCursorCoords = { x: 0, y: 0 }

  const exitPointerLockTimeout = createTimeout()
  const syntheticClickTimeout = createTimeout()

  const [isTouchInput, setIsTouchInput] = createSignal(false)
  const [isPointerLockDenied, setIsPointerLockDenied] = createSignal(false)
  // Per-scrub-area state so only the active scrub area renders its custom cursor.
  const [isScrubbing, setIsScrubbing] = createSignal(false)

  function onScrub({ movementX, movementY }: PointerEvent): void {
    const virtualCursor = scrubAreaCursorEl
    const el = scrubAreaNode
    if (!virtualCursor || !el) {
      return
    }

    const rect = getViewportRect(untrack(teleportDistance), el)
    const coords = virtualCursorCoords

    const newCoords = {
      x: wrap(
        Math.round(coords.x + movementX),
        virtualCursor.offsetWidth / 2,
        rect.left,
        rect.right,
      ),
      y: wrap(
        Math.round(coords.y + movementY),
        virtualCursor.offsetHeight / 2,
        rect.top,
        rect.bottom,
      ),
    }

    virtualCursorCoords = newCoords
    updateCursorTransform(virtualCursor, newCoords.x, newCoords.y)
  }

  function onScrubbingChange(scrubbingValue: boolean, { clientX, clientY }: PointerEvent): void {
    setIsScrubbing(scrubbingValue)
    root.setIsScrubbing(scrubbingValue)

    const virtualCursor = scrubAreaCursorEl
    if (!virtualCursor || !scrubbingValue) {
      return
    }

    const initialCoords = {
      x: clientX - virtualCursor.offsetWidth / 2,
      y: clientY - virtualCursor.offsetHeight / 2,
    }

    virtualCursorCoords = initialCoords
    updateCursorTransform(virtualCursor, initialCoords.x, initialCoords.y)
  }

  let disposed = false
  onCleanup(() => {
    disposed = true
  })

  // Register global scrubbing pointer listeners while actively scrubbing.
  createEffect(
    () => [isScrubbing(), root.state.disabled, root.state.readOnly] as const,
    ([scrubbing, disabled, readOnly]) => {
      if (disabled || readOnly || !scrubbing) {
        return
      }

      let cumulativeDelta = 0

      const handleScrubPointerUp = (event: PointerEvent) => {
        const handler = () => {
          try {
            const doc = scrubAreaNode?.ownerDocument ?? document
            doc.exitPointerLock?.()
          } catch {
            // Ignore pointer lock errors.
          } finally {
            scrubbingActive = false
            onScrubbingChange(false, event)
            root.onValueCommitted(
              root.getLastChangedValue() ?? untrack(() => root.state.value),
              createGenericEventDetails(NUMBER_FIELD_REASONS.scrub, event as never),
            )

            const downTarget = pointerDownTarget
            const input = untrack(root.inputElement)
            if (!didMove && downTarget !== null && input) {
              const win = input.ownerDocument?.defaultView ?? window
              const MouseEventConstructor = win.MouseEvent
              syntheticClickTimeout.start(0, () => {
                if (nativeClickReceived) {
                  return
                }
                downTarget.dispatchEvent(
                  new MouseEventConstructor('click', {
                    bubbles: true,
                    cancelable: true,
                  }),
                )
              })
            }

            didMove = false
            pointerDownTarget = null
          }
        }

        if (isGeckoEngine()) {
          exitPointerLockTimeout.start(20, handler)
        } else {
          handler()
        }
      }

      const handleScrubPointerMove = (event: PointerEvent) => {
        if (!scrubbingActive) {
          return
        }

        event.preventDefault()
        onScrub(event)

        const { movementX, movementY } = event
        const currentDir = untrack(direction)
        const sensitivity = untrack(pixelSensitivity)

        cumulativeDelta += currentDir === 'vertical' ? movementY : movementX

        if (Math.abs(cumulativeDelta) >= sensitivity) {
          cumulativeDelta = 0
          didMove = true
          const dValue = currentDir === 'vertical' ? -movementY : movementX
          const stepAmount = root.getStepAmount(event)
          const rawAmount = dValue * stepAmount

          if (rawAmount !== 0) {
            root.setAllowInputSync(true)
            root.incrementValue(Math.abs(stepAmount), {
              steps: Math.abs(dValue),
              direction: rawAmount >= 0 ? 1 : -1,
              event,
              reason: NUMBER_FIELD_REASONS.scrub,
            })
          }
        }
      }

      const win = (root.inputElement() ?? scrubAreaEl())?.ownerDocument?.defaultView ?? window
      const unsubUp = attachEventListener(win, 'pointerup', handleScrubPointerUp, true)
      const unsubMove = attachEventListener(win, 'pointermove', handleScrubPointerMove, true)

      return () => {
        exitPointerLockTimeout.clear()
        unsubUp()
        unsubMove()
      }
    },
  )

  // Release pointer lock and clear root scrubbing state on unmount. Scrubbing starts from
  // pointer handlers (not a reactive setup), so teardown is a plain `onCleanup`; the root
  // signal opts in to `ownedWrite` for exactly this disposal write.
  onCleanup(() => {
    if (scrubbingActive) {
      scrubbingActive = false
      root.setIsScrubbing(false)
      try {
        const doc = scrubAreaNode?.ownerDocument ?? document
        doc.exitPointerLock?.()
      } catch {
        // Ignore errors.
      }
    }
  })

  // Prevent touch scrolling while scrubbing.
  createEffect(
    () => [scrubAreaEl(), root.state.disabled, root.state.readOnly] as const,
    ([el, disabled, readOnly]) => {
      if (!el || disabled || readOnly) {
        return
      }

      return attachEventListener(el, 'touchstart', handleTouchStart, { passive: false })
    },
  )

  // Track native clicks in capture phase to avoid synthesizing a duplicate click.
  createEffect(
    () => scrubAreaEl(),
    (el) => {
      if (!el) {
        return
      }
      return attachEventListener(
        el,
        'click',
        () => {
          nativeClickReceived = true
        },
        true,
      )
    },
  )

  const assignRef = (el: HTMLSpanElement): void => {
    scrubAreaNode = el
    setScrubAreaEl(el)
  }

  const handlePointerDown = async (
    event: PointerEvent & { currentTarget: HTMLSpanElement; target: Element },
  ): Promise<void> => {
    const currentState = root.state
    if (event.defaultPrevented || currentState.readOnly || event.button || currentState.disabled) {
      return
    }

    const isTouch = event.pointerType === 'touch'
    setIsTouchInput(isTouch)

    if (event.pointerType === 'mouse') {
      event.preventDefault()
      root.focusInput()
    }

    scrubbingActive = true
    didMove = false
    nativeClickReceived = false
    syntheticClickTimeout.clear()
    pointerDownTarget = getEventTarget(event)
    onScrubbingChange(true, event)

    if (!isTouch && !isWebKitEngine()) {
      try {
        const doc = scrubAreaNode?.ownerDocument ?? document
        if (typeof doc.body?.requestPointerLock === 'function') {
          await doc.body.requestPointerLock()
          if (disposed || !scrubbingActive) {
            doc.exitPointerLock?.()
            return
          }
          setIsPointerLockDenied(false)
        } else if (!disposed) {
          setIsPointerLockDenied(true)
        }
      } catch {
        if (!disposed) {
          setIsPointerLockDenied(true)
        }
      } finally {
        if (!disposed && scrubbingActive) {
          onScrubbingChange(true, event)
        }
      }
    }
  }

  const rest = omit(
    props,
    'ref',
    'direction',
    'pixelSensitivity',
    'teleportDistance',
    'onPointerDown',
  )

  const contextValue: NumberFieldScrubAreaContextValue = {
    isScrubbing,
    isTouchInput,
    isPointerLockDenied,
    setScrubAreaCursorElement: (el) => {
      scrubAreaCursorEl = el
    },
  }

  return (
    <NumberFieldScrubAreaContextProvider value={contextValue}>
      <Render
        defaultTag="span"
        state={root.state}
        role="presentation"
        data-scrubbing={root.state.scrubbing}
        data-disabled={root.state.disabled}
        data-readonly={root.state.readOnly}
        data-required={root.state.required}
        data-valid={root.state.valid === true}
        data-invalid={root.state.valid === false}
        data-touched={root.state.touched}
        data-dirty={root.state.dirty}
        data-filled={root.state.filled}
        data-focused={root.state.focused}
        {...rest}
        ref={[props.ref, assignRef]}
        baseStyle={SCRUB_AREA_STYLE}
        onPointerDown={composeHandlers(props.onPointerDown, (e) => {
          void handlePointerDown(e)
        })}
      />
    </NumberFieldScrubAreaContextProvider>
  )
}

export namespace NumberFieldScrubArea {
  export type State = NumberFieldScrubAreaState
  export type Props = NumberFieldScrubAreaProps
}
