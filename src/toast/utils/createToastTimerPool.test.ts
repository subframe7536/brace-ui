import { afterEach, describe, expect, it, vi } from 'vitest'

import { createToastTimerPool } from './createToastTimerPool'

describe('createToastTimerPool', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps newly scheduled timers paused while the pool is paused', () => {
    vi.useFakeTimers()
    const pool = createToastTimerPool({ isExpandedOrOutOfFocusNow: () => false })
    const fired = vi.fn<() => void>()

    pool.pauseTimers()
    pool.scheduleTimer('t1', 100, fired)

    vi.advanceTimersByTime(500)
    expect(fired).not.toHaveBeenCalled()

    pool.resumeTimers()
    vi.advanceTimersByTime(99)
    expect(fired).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(fired).toHaveBeenCalledTimes(1)
  })

  it('ignores scheduleTimer calls after dispose', () => {
    vi.useFakeTimers()
    const pool = createToastTimerPool({ isExpandedOrOutOfFocusNow: () => false })
    const fired = vi.fn<() => void>()

    pool.dispose()
    pool.scheduleTimer('t1', 100, fired)

    expect(pool.hasTimer('t1')).toBe(false)
    vi.advanceTimersByTime(500)
    expect(fired).not.toHaveBeenCalled()
  })

  it('resumes timers scheduled while expanded/out-of-focus without resetting running timers', () => {
    vi.useFakeTimers()
    let expandedOrOutOfFocus = false
    const pool = createToastTimerPool({
      isExpandedOrOutOfFocusNow: () => expandedOrOutOfFocus,
    })

    const runningFired = vi.fn<() => void>()
    const pausedFired = vi.fn<() => void>()

    pool.scheduleTimer('running', 100, runningFired)
    vi.advanceTimersByTime(60)

    expandedOrOutOfFocus = true
    pool.scheduleTimer('paused', 100, pausedFired)

    vi.advanceTimersByTime(20)
    expect(runningFired).not.toHaveBeenCalled()
    expect(pausedFired).not.toHaveBeenCalled()

    expandedOrOutOfFocus = false
    pool.resumeTimers()

    // Already-running timer keeps its remaining 20ms instead of resetting to 100ms
    vi.advanceTimersByTime(20)
    expect(runningFired).toHaveBeenCalledTimes(1)
    expect(pausedFired).not.toHaveBeenCalled()

    // Timer inserted while paused starts on resumeTimers even though poolState was 'running'
    vi.advanceTimersByTime(80)
    expect(pausedFired).toHaveBeenCalledTimes(1)
  })
})
