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
   * Minimum time in milliseconds between consecutive step invocations; ticks sooner than this are skipped.
   * @default 0
   */
  throttleMs?: number | (() => number)
  /**
   * Optional predicate checked before starting and before every tick.
   */
  isDisabled?: () => boolean
  /**
   * Whether the controller attaches its own global `pointerup`/`pointercancel`/`mouseup`/`blur`
   * release listeners. Set to `false` when the caller manages pointer release ownership directly.
   * @default true
   */
  manageGlobalRelease?: boolean
  /**
   * Optional element (or accessor) used to scope `contextmenu` suppression to the active held
   * control and its descendants. When omitted, any `contextmenu` event while active is suppressed.
   */
  contextMenuTarget?: Element | null | (() => Element | null | undefined)
}

export interface PressAndHoldController {
  start: (event?: PointerEvent | MouseEvent) => void
  pause: () => void
  resume: (event?: PointerEvent | MouseEvent) => void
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

function handleContextMenu(event: Event): void {
  event.preventDefault()
}

/**
 * Auto-repeating pointer hold controller for stepper buttons (`NumberField`) and scroll controls.
 */
export function createPressAndHold(options: CreatePressAndHoldOptions): PressAndHoldController {
  const getInitialDelayMs = (): number =>
    typeof options.initialDelayMs === 'function'
      ? options.initialDelayMs()
      : (options.initialDelayMs ?? 400)
  const getRepeatIntervalMs = (): number =>
    typeof options.repeatIntervalMs === 'function'
      ? options.repeatIntervalMs()
      : (options.repeatIntervalMs ?? 60)
  const getThrottleMs = (): number =>
    typeof options.throttleMs === 'function' ? options.throttleMs() : (options.throttleMs ?? 0)

  let state: PressAndHoldState = IDLE_STATE
  let lastTriggeredAt = Number.NEGATIVE_INFINITY

  const handleGlobalRelease = (): void => {
    stop()
  }

  function attachGlobalListeners(win: Window | undefined): () => void {
    const manageGlobalRelease = options.manageGlobalRelease ?? true
    const contextMenuTarget =
      options.contextMenuTarget === undefined
        ? win
        : typeof options.contextMenuTarget === 'function'
          ? options.contextMenuTarget()
          : options.contextMenuTarget

    if (win && manageGlobalRelease) {
      win.addEventListener('pointerup', handleGlobalRelease, true)
      win.addEventListener('pointercancel', handleGlobalRelease, true)
      win.addEventListener('mouseup', handleGlobalRelease, true)
      win.addEventListener('blur', handleGlobalRelease)
    }
    if (contextMenuTarget) {
      contextMenuTarget.addEventListener('contextmenu', handleContextMenu, true)
    }
    return () => {
      if (win && manageGlobalRelease) {
        win.removeEventListener('pointerup', handleGlobalRelease, true)
        win.removeEventListener('pointercancel', handleGlobalRelease, true)
        win.removeEventListener('mouseup', handleGlobalRelease, true)
        win.removeEventListener('blur', handleGlobalRelease)
      }
      if (contextMenuTarget) {
        contextMenuTarget.removeEventListener('contextmenu', handleContextMenu, true)
      }
    }
  }

  function invokeStepSafely(): void {
    const throttleMs = Math.max(0, getThrottleMs())
    if (throttleMs > 0) {
      const now = Date.now()
      if (now - lastTriggeredAt < throttleMs) {
        return
      }
      lastTriggeredAt = now
    }

    try {
      options.onStep()
    } catch (error) {
      stop()
      throw error
    }
  }

  function pause(): void {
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

  function stop(): void {
    lastTriggeredAt = Number.NEGATIVE_INFINITY
    pause()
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

  function resume(event?: PointerEvent | MouseEvent): void {
    if (options.isDisabled?.()) {
      return
    }

    pause()

    const win =
      (event?.view as Window | null | undefined) ??
      (typeof window !== 'undefined' ? window : undefined)
    const releaseListeners = attachGlobalListeners(win)
    const repeatTimer = setInterval(() => {
      if (state.status !== 'repeating' || options.isDisabled?.()) {
        stop()
        return
      }
      invokeStepSafely()
    }, getRepeatIntervalMs())

    state = { status: 'repeating', repeatTimer, releaseListeners }
  }

  if (getOwner()) {
    onCleanup(stop)
  }

  return {
    start,
    pause,
    resume,
    stop,
    isActive: () => state.status !== 'idle',
  }
}
