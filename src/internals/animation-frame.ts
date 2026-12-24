import { getOwner, onCleanup } from 'solid-js'

export interface AnimationFrameController {
  /**
   * Schedules `fn` for the next animation frame, replacing any frame already pending.
   */
  request: (fn: () => void) => void
  /**
   * Cancels the pending frame, if any.
   */
  cancel: () => void
}

/**
 * Cancellable single-slot animation frame scheduler. When created under a SolidJS reactive
 * owner, the pending frame is cancelled automatically on disposal.
 */
export function createAnimationFrame(): AnimationFrameController {
  let frameId: number | null = null

  function cancel(): void {
    if (frameId !== null) {
      cancelAnimationFrame(frameId)
      frameId = null
    }
  }

  function request(fn: () => void): void {
    cancel()
    frameId = requestAnimationFrame(() => {
      frameId = null
      fn()
    })
  }

  if (getOwner()) {
    onCleanup(cancel)
  }

  return { request, cancel }
}
