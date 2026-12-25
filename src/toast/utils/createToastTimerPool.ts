import type { TimeoutController } from '../../internals/timeout-manager'

function createManualTimeout(): TimeoutController {
  let timerId: ReturnType<typeof setTimeout> | undefined

  function clear(): void {
    if (timerId !== undefined) {
      clearTimeout(timerId)
      timerId = undefined
    }
  }

  return {
    start(delay: number, fn: () => void): void {
      clear()
      timerId = setTimeout(() => {
        timerId = undefined
        fn()
      }, delay)
    },
    clear,
    isStarted(): boolean {
      return timerId !== undefined
    },
  }
}

export type ToastTimerEntry =
  | {
      readonly status: 'running'
      readonly timeout: TimeoutController
      /** Timestamp of the last time the timeout started running. */
      readonly start: number
      /** Full timeout duration, used to restart a timer that elapsed while throttled. */
      readonly delay: number
      /** Time left before the toast auto-dismisses, excluding any paused time. */
      readonly remaining: number
      readonly callback: () => void
    }
  | {
      readonly status: 'paused'
      /** Full timeout duration, used to restart a timer that elapsed while throttled. */
      readonly delay: number
      /** Time left before the toast auto-dismisses, excluding any paused time. */
      readonly remaining: number
      readonly callback: () => void
    }

export type TimerInfo = ToastTimerEntry

type TimerPoolState = 'running' | 'paused' | 'disposed'

export interface CreateToastTimerPoolOptions {
  isExpandedOrOutOfFocusNow: () => boolean
}

export interface ToastTimerPool {
  hasTimer: (id: string) => boolean
  scheduleTimer: (id: string, delay: number, callback: () => void) => void
  pauseTimers: () => void
  resumeTimers: () => void
  clearTimer: (id: string) => void
  clearTimers: () => void
  dispose: () => void
}

/**
 * Manages auto-dismiss timers for active toasts with pause/resume accounting.
 */
export function createToastTimerPool(options: CreateToastTimerPoolOptions): ToastTimerPool {
  const timers = new Map<string, ToastTimerEntry>()
  let poolState: TimerPoolState = 'running'

  function resetPausedStateIfNoTimersRemain() {
    if (timers.size === 0 && poolState === 'paused') {
      poolState = 'running'
    }
  }

  function handleTimerFired(id: string) {
    timers.delete(id)
    resetPausedStateIfNoTimersRemain()
  }

  function startEntry(
    id: string,
    delay: number,
    remaining: number,
    callback: () => void,
    existingTimeout?: TimeoutController,
  ): ToastTimerEntry {
    const resolvedRemaining = remaining > 0 ? remaining : delay
    const timeout = existingTimeout ?? createManualTimeout()
    timeout.start(resolvedRemaining, () => {
      handleTimerFired(id)
      callback()
    })
    return {
      status: 'running',
      timeout,
      start: Date.now(),
      delay,
      remaining: resolvedRemaining,
      callback,
    }
  }

  function pauseEntry(entry: ToastTimerEntry): ToastTimerEntry {
    if (entry.status !== 'running') {
      return entry
    }
    const elapsed = entry.timeout.isStarted() ? Date.now() - entry.start : 0
    entry.timeout.clear()
    return {
      status: 'paused',
      delay: entry.delay,
      remaining: Math.max(entry.remaining - elapsed, 0),
      callback: entry.callback,
    }
  }

  function stopTimers() {
    for (const [id, entry] of timers.entries()) {
      if (entry.status === 'running') {
        timers.set(id, pauseEntry(entry))
      }
    }
  }

  function startTimers() {
    for (const [id, entry] of timers.entries()) {
      if (entry.status === 'paused') {
        timers.set(id, startEntry(id, entry.delay, entry.remaining, entry.callback))
      }
    }
  }

  function pauseTimers() {
    if (poolState !== 'running') {
      return
    }
    poolState = 'paused'
    stopTimers()
  }

  function resumeTimers() {
    if (poolState === 'disposed' || options.isExpandedOrOutOfFocusNow()) {
      return
    }
    poolState = 'running'
    startTimers()
  }

  function clearTimers() {
    for (const entry of timers.values()) {
      if (entry.status === 'running') {
        entry.timeout.clear()
      }
    }
    timers.clear()
    if (poolState === 'paused') {
      poolState = 'running'
    }
  }

  function clearTimer(id: string) {
    const entry = timers.get(id)
    if (entry?.status === 'running') {
      entry.timeout.clear()
    }
    timers.delete(id)
    resetPausedStateIfNoTimersRemain()
  }

  function scheduleTimer(id: string, delay: number, callback: () => void) {
    if (poolState === 'disposed') {
      return
    }

    const existing = timers.get(id)
    if (existing?.status === 'running') {
      existing.timeout.clear()
    }

    const shouldStartActive = poolState === 'running' && !options.isExpandedOrOutOfFocusNow()
    if (shouldStartActive) {
      timers.set(id, startEntry(id, delay, delay, callback))
    } else {
      timers.set(id, {
        status: 'paused',
        delay,
        remaining: delay,
        callback,
      })
    }
  }

  function dispose() {
    poolState = 'disposed'
    stopTimers()
    clearTimers()
  }

  return {
    hasTimer: (id) => timers.has(id),
    scheduleTimer,
    pauseTimers,
    resumeTimers,
    clearTimer,
    clearTimers,
    dispose,
  }
}
