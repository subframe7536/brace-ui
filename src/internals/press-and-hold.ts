import { getOwner, onCleanup } from 'solid-js'

export interface CreatePressAndHoldOptions {
  /**
   * Callback executed immediately on press and on every repeat tick while held.
   */
  onStep: () => void
  /**
   * Delay in milliseconds before auto-repeat begins.
   * @default 400
   */
  initialDelayMs?: number | (() => number)
  /**
   * Interval in milliseconds between repeated ticks.
   * @default 60
   */
  repeatIntervalMs?: number | (() => number)
  /**
   * Optional predicate checked before starting and before every tick.
   */
  isDisabled?: () => boolean
}

export interface PressAndHoldController {
  start: (event?: PointerEvent | MouseEvent) => void
  stop: () => void
  isActive: () => boolean
}

type PressAndHoldState =
  | { readonly status: 'idle' }
  | { readonly status: 'starting'; readonly releaseListeners: () => void }
  | {
      readonly status: 'delaying'
      readonly delayTimer: ReturnType<typeof setTimeout>
      readonly releaseListeners: () => void
    }
  | {
      readonly status: 'repeating'
      readonly repeatTimer: ReturnType<typeof setInterval>
      readonly releaseListeners: () => void
    }

const IDLE_STATE: PressAndHoldState = { status: 'idle' }

/**
 * Auto-repeating pointer hold controller for stepper buttons (`NumberField`) and scroll controls.
 */
function handleContextMenu(event: Event): void {
  event.preventDefault()
}

export function createPressAndHold(options: CreatePressAndHoldOptions): PressAndHoldController {
  const getInitialDelayMs = (): number =>
    typeof options.initialDelayMs === 'function'
      ? options.initialDelayMs()
      : (options.initialDelayMs ?? 400)
  const getRepeatIntervalMs = (): number =>
    typeof options.repeatIntervalMs === 'function'
      ? options.repeatIntervalMs()
      : (options.repeatIntervalMs ?? 60)

  let state: PressAndHoldState = IDLE_STATE

  const handleGlobalRelease = (): void => {
    stop()
  }

  function attachGlobalListeners(win: Window | undefined): () => void {
    if (!win) {
      return () => {}
    }
    win.addEventListener('pointerup', handleGlobalRelease, true)
    win.addEventListener('pointercancel', handleGlobalRelease, true)
    win.addEventListener('mouseup', handleGlobalRelease, true)
    win.addEventListener('blur', handleGlobalRelease)
    win.addEventListener('contextmenu', handleContextMenu, true)
    return () => {
      win.removeEventListener('pointerup', handleGlobalRelease, true)
      win.removeEventListener('pointercancel', handleGlobalRelease, true)
      win.removeEventListener('mouseup', handleGlobalRelease, true)
      win.removeEventListener('blur', handleGlobalRelease)
      win.removeEventListener('contextmenu', handleContextMenu, true)
    }
  }

  function invokeStepSafely(): void {
    try {
      options.onStep()
    } catch (error) {
      stop()
      throw error
    }
  }

  function stop(): void {
    const prev = state
    state = IDLE_STATE
    switch (prev.status) {
      case 'idle':
        return
      case 'starting':
        prev.releaseListeners()
        return
      case 'delaying':
        clearTimeout(prev.delayTimer)
        prev.releaseListeners()
        return
      case 'repeating':
        clearInterval(prev.repeatTimer)
        prev.releaseListeners()
        break
    }
  }

  function start(event?: PointerEvent | MouseEvent): void {
    if (event && event.button !== 0) {
      return
    }
    if (options.isDisabled?.()) {
      return
    }

    stop()

    const win =
      (event?.view as Window | null | undefined) ??
      (typeof window !== 'undefined' ? window : undefined)
    const releaseListeners = attachGlobalListeners(win)
    state = { status: 'starting', releaseListeners }

    invokeStepSafely()
    if (state.status !== 'starting' || options.isDisabled?.()) {
      stop()
      return
    }

    const delayTimer = setTimeout(() => {
      if (state.status !== 'delaying' || options.isDisabled?.()) {
        stop()
        return
      }
      const { releaseListeners: activeRelease } = state
      state = { status: 'starting', releaseListeners: activeRelease }

      invokeStepSafely()
      if (state.status !== 'starting' || options.isDisabled?.()) {
        stop()
        return
      }

      const repeatTimer = setInterval(() => {
        if (state.status !== 'repeating' || options.isDisabled?.()) {
          stop()
          return
        }
        invokeStepSafely()
      }, getRepeatIntervalMs())

      state = { status: 'repeating', repeatTimer, releaseListeners: activeRelease }
    }, getInitialDelayMs())

    state = { status: 'delaying', delayTimer, releaseListeners }
  }

  if (getOwner()) {
    onCleanup(stop)
  }

  return {
    start,
    stop,
    isActive: () => state.status !== 'idle',
  }
}
