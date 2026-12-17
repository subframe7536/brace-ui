import { createEffect, onCleanup, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'

import { getFiniteAnimations } from '../transition-status'

export interface CreateTriggerSwitchTransitionOptions {
  open: Accessor<boolean>
  /**
   * Raw `instantType`. Read raw, because the exposed `instantType` deliberately hides
   * `trigger-change` while closed — which is exactly when it has to be cleared.
   */
  instantType: Accessor<string | undefined>
  setInstantType: (value: 'trigger-change' | undefined) => void
  /**
   * The trigger element that currently owns the popup.
   */
  triggerElement: Accessor<Element | undefined>
  positionerElement: Accessor<HTMLElement | undefined>
}

/**
 * Lets the positioner animate while a popup moves between detached triggers.
 *
 * The positioner is normally marked instant, so a hand-off from one trigger to
 * another would teleport. Clearing `instantType` for the duration of the move
 * lets it transition, and `trigger-change` is restored once the move finishes.
 *
 * The restoration is deferred until the move's animations finish, so it can
 * outlive the move that scheduled it. The trigger element is retained through
 * the exit transition, so a close alone does not change the trigger and
 * nothing would otherwise re-run this effect to abort it — a popup that closes
 * and reopens on the same trigger mid-exit would inherit the stale callback and
 * lose its own transition. Closing therefore cancels the pending restoration
 * explicitly.
 *
 * Applying `trigger-change` to a closed popup is prevented separately, by the
 * roots' `instantType` accessor, since a controlled `open={false}` commit
 * reaches the popup without passing through `setOpen`.
 */
export function createTriggerSwitchTransition(options: CreateTriggerSwitchTransitionOptions): void {
  let previousTrigger: Element | undefined
  let pendingSwitch = 0
  let frameId: number | undefined

  const cancelPending = (): void => {
    pendingSwitch += 1
    if (frameId !== undefined && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(frameId)
    }
    frameId = undefined
  }

  onCleanup(cancelPending)

  createEffect(options.open, (isOpen) => {
    if (isOpen) {
      return
    }

    cancelPending()

    // `trigger-change` belongs to the open cycle that scheduled it. The accessor
    // stops a closed popup from rendering it, but the value has to be dropped
    // too: a controlled reopen changes only `open`, so nothing would run again
    // to replace it, and the accessor would start exposing the old value against
    // the new cycle.
    if (untrack(options.instantType) === 'trigger-change') {
      options.setInstantType(undefined)
    }
  })

  createEffect(options.triggerElement, (currentTrigger) => {
    const prev = previousTrigger

    if (currentTrigger) {
      previousTrigger = currentTrigger
    }

    if (!prev || !currentTrigger || currentTrigger === prev) {
      return
    }

    // The trigger element can also change while the popup is closing, when a
    // trigger is replaced by a new element. There is no move to animate, so a
    // restoration scheduled here would survive into whatever opens next.
    if (!untrack(options.open)) {
      return
    }

    cancelPending()
    const token = pendingSwitch
    options.setInstantType(undefined)

    const restore = (): void => {
      // The close cancellation covers a committed close, but the animations can
      // finish in the same frame the close commits. Writing `trigger-change`
      // then would leave stale state behind for the next open to inherit.
      if (token === pendingSwitch && untrack(options.open)) {
        options.setInstantType('trigger-change')
      }
    }

    // Wait a frame so the new position is applied and its transitions have started.
    const waitForAnimations = (): void => {
      frameId = undefined
      if (token !== pendingSwitch) {
        return
      }
      const animations = getFiniteAnimations(untrack(options.positionerElement))
      if (animations.length === 0) {
        restore()
        return
      }
      void Promise.allSettled(animations.map((animation) => animation.finished)).then(restore)
    }

    if (typeof requestAnimationFrame === 'function') {
      frameId = requestAnimationFrame(waitForAnimations)
    } else {
      queueMicrotask(waitForAnimations)
    }
  })
}
